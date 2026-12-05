// ============================================================
//  🚜 GOOGLE APPS SCRIPT — REST API Backend (Ultra-Fast 24/7 V6.5)
//  🌾 ระบบบันทึกเวลาสแกนใบหน้าพนักงานขับรถตัดอ้อย + GPS + รูปถ่ายสด
//  ⚡ ปรับปรุงความเสถียร 100% รองรับ CORS, JSON, Error Recovery
// ============================================================

// ============================================================
// เมนูอัตโนมัติบน Google Spreadsheet (Custom Menu)
// ============================================================
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('🚜 ระบบคนขับรถตัดอ้อย (Smart Harvest)')
    .addItem('⚡ 1. ติดตั้ง / จัดรูปแบบตารางทั้งหมด (Setup Sheets)', 'setupAllSheets')
    .addItem('⚙️ 2. ตั้งค่าระบบแจ้งเตือน LINE (Setup Config Sheet)', 'setupConfigSheet')
    .addSeparator()
    .addItem('📊 3. ส่งรายงานยอดสแกนเข้า LINE ทันที (Send Report Now)', 'manualSendDailyReport')
    .addItem('⏰ 4. ตั้งเวลาส่งรายงานอัตโนมัติ 08:00 น. ทุกวัน (Set Daily 8AM Trigger)', 'setupDailyTrigger8AM')
    .addSeparator()
    .addItem('👥 5. เพิ่มข้อมูลตัวอย่างคนขับ (Add Sample Driver)', 'addSampleDriver')
    .addItem('🔄 6. ล้างแคชระบบ (Clear Server Cache)', 'clearServerCache')
    .addItem('🧹 7. ล้างประวัติการลงเวลา (Clear Attendance)', 'clearAttendanceLogs')
    .addItem('ℹ️ 8. วิธีใช้งาน & ตรวจสอบระบบ (Help & Status)', 'showHelpDialog')
    .addToUi();
}

function onEdit(e) {
  clearServerCache();
}

// ============================================================
// REST API Endpoints (doGet / doPost)
// ============================================================
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : '';
  let result;

  try {
    const isForceRefresh = !!(e && e.parameter && (e.parameter.refresh === '1' || e.parameter._t));
    if (action === 'getInitData' || action === 'getKnownFaces') {
      result = getInitData(isForceRefresh);
    } else if (action === 'getRecentLogs') {
      result = getRecentLogs();
    } else if (action === 'setupSheets') {
      result = setupAllSheets(true);
    } else if (action === 'clearCache') {
      clearServerCache();
      result = { success: true, message: 'ล้างแคชเรียบร้อย' };
    } else {
      result = { 
        status: 'online', 
        system: 'Smart Sugarcane Harvester Attendance API (24/7 Fast Mode)', 
        version: '6.5.0',
        timestamp: new Date().toISOString()
      };
    }
  } catch (err) {
    result = { success: false, error: err.toString() };
  }

  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  let data;
  try {
    if (e && e.postData && e.postData.contents) {
      data = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      data = e.parameter;
    } else {
      data = {};
    }
  } catch (err) {
    try {
      data = (e && e.parameter) ? e.parameter : {};
    } catch (e2) {
      return ContentService
        .createTextOutput(JSON.stringify({ success: false, error: 'Invalid JSON body: ' + err.toString() }))
        .setMimeType(ContentService.MimeType.JSON);
    }
  }

  // ตรวจจับกรณี LINE Webhook ส่งคำขอเข้ามา
  if (data && data.events && Array.isArray(data.events)) {
    handleLineWebhook(data);
    return ContentService.createTextOutput('OK').setMimeType(ContentService.MimeType.TEXT);
  }

  const action = data.action;
  let result;

  try {
    if (action === 'registerUser') {
      result = registerUser(data);
    } else if (action === 'logAttendance') {
      result = logAttendance(data);
    } else if (action === 'setupSheets') {
      result = setupAllSheets(true);
    } else {
      result = { success: false, error: 'Unknown action: ' + action };
    }
  } catch (err) {
    result = { success: false, error: err.toString() };
  }

  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

// ============================================================
// ⚡ Ultra-Fast Init Data
// ============================================================
function getScanSchedule() {
  const startRaw = getConfigValue('SCAN_START_TIME', '00:00');
  const endRaw = getConfigValue('SCAN_END_TIME', '23:59');

  const formatTimeVal = (val, fallback) => {
    if (!val) return fallback;
    if (val instanceof Date) {
      return Utilities.formatDate(val, Session.getScriptTimeZone(), 'HH:mm');
    }
    const str = String(val).trim();
    const match = str.match(/^(\d{1,2}):(\d{2})/);
    if (match) {
      return match[1].padStart(2, '0') + ':' + match[2];
    }
    return fallback;
  };

  return {
    startTime: formatTimeVal(startRaw, '00:00'),
    endTime: formatTimeVal(endRaw, '23:59')
  };
}

function getInitData(forceRefresh) {
  const knownFaces = getKnownFaces(forceRefresh);
  const scanSchedule = getScanSchedule();
  return {
    success: true,
    knownFaces: knownFaces,
    scanSchedule: scanSchedule,
    timestamp: new Date().getTime()
  };
}

// ============================================================
// 🖼️ จัดการบันทึกรูปภาพลง Google Drive & สร้างสูตร =IMAGE()
// ============================================================
function saveBase64ImageToDrive(base64Data, filename, folderName) {
  if (!base64Data || typeof base64Data !== 'string' || !base64Data.includes('base64')) {
    return { formula: '-', viewUrl: '' };
  }

  try {
    const targetFolderName = folderName || 'FaceScan_Cane_Photos';
    let rootFolder;
    const folders = DriveApp.getFoldersByName(targetFolderName);
    if (folders.hasNext()) {
      rootFolder = folders.next();
    } else {
      rootFolder = DriveApp.createFolder(targetFolderName);
    }

    const cleaned = base64Data.replace(/^data:image\/\w+;base64,/, '');
    const decoded = Utilities.base64Decode(cleaned);
    const safeName = (filename || 'photo').replace(/[^a-zA-Z0-9_\u0E00-\u0E7F-]/g, '_') + '_' + Date.now();
    const blob = Utilities.newBlob(decoded, 'image/jpeg', safeName + '.jpg');
    
    const file = rootFolder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    const fileId = file.getId();
    const thumbUrl = `https://drive.google.com/thumbnail?id=${fileId}&sz=w200`;
    const viewUrl = file.getUrl();
    const formula = `=IMAGE("${thumbUrl}")`;

    return { formula: formula, viewUrl: viewUrl };
  } catch (e) {
    return { formula: '-', viewUrl: '' };
  }
}

// ============================================================
// 1. จัดการข้อมูลคนขับ (Users Sheet พร้อมรูปถ่าย)
// โครงสร้าง: Driver ID | รูปถ่ายใบหน้า | ชื่อ-นามสกุล | เบอร์รถตัด | Face Descriptor | วันที่ลงทะเบียน | ลิงก์รูปภาพ Drive
// ============================================================
function registerUser(data) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(12000);

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName('Users');
    if (!sheet) {
      setupAllSheets(true);
      sheet = ss.getSheetByName('Users');
    }

    const driverId   = data.driverId || data.empId || '-';
    const name       = data.name || '-';
    const vehicleNo  = data.vehicleNo || '-';
    const descriptor = JSON.stringify(data.faceDescriptor || []);
    const regDate    = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'd/M/yyyy HH:mm:ss');

    // บันทึกรูปภาพลง Google Drive
    const photoResult = saveBase64ImageToDrive(data.imageBase64, 'Reg_' + driverId + '_' + name, 'FaceScan_Driver_Registered_Photos');

    const rowData = [
      "'" + driverId,
      photoResult.formula, // แสดงรูปผ่าน =IMAGE()
      name,
      "'" + vehicleNo,
      descriptor,
      "'" + regDate,
      photoResult.viewUrl
    ];

    // ตรวจสอบว่ามี driverId นี้อยู่แล้วหรือไม่ ถ้ามีให้อัปเดตแถวเดิม ป้องกันข้อมูลซ้ำซ้อน
    let existingRow = -1;
    if (sheet.getLastRow() > 1) {
      const existingData = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
      for (let r = 0; r < existingData.length; r++) {
        const rowId = String(existingData[r][0] || '').trim().toUpperCase();
        if (rowId === String(driverId).trim().toUpperCase()) {
          existingRow = r + 2; // แถวที่พบ (แถว 1 คือ Header)
          break;
        }
      }
    }

    if (existingRow > -1) {
      sheet.getRange(existingRow, 1, 1, rowData.length).setValues([rowData]);
      sheet.setRowHeight(existingRow, 60);
    } else {
      sheet.appendRow(rowData);
      const lastRow = sheet.getLastRow();
      sheet.setRowHeight(lastRow, 60);
    }

    clearServerCache();

    return { 
      success: true, 
      message: 'บันทึกข้อมูลและรูปถ่ายพนักงานขับรถตัดอ้อยเรียบร้อย' 
    };
  } catch (err) {
    return { success: false, message: 'เกิดข้อผิดพลาด: ' + err.toString() };
  } finally {
    lock.releaseLock();
  }
}

function getKnownFaces(forceRefresh) {
  const cache = CacheService.getScriptCache();
  
  if (!forceRefresh) {
    const cachedData = cache.get('KNOWN_FACES_DATA_V65');
    if (cachedData) {
      try {
        return JSON.parse(cachedData);
      } catch (e) {}
    }
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Users');
    if (!sheet) return [];

    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) return [];

    let users = [];
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      let driverId, name, vehicleNo, jsonStr;

      // ตรวจหาคอลัมน์ที่มี Face Descriptor JSON (เริ่มต้นด้วย '[')
      let descIndex = -1;
      for (let c = 0; c < row.length; c++) {
        if (typeof row[c] === 'string' && row[c].startsWith('[')) {
          descIndex = c;
          break;
        }
      }

      if (descIndex !== -1) {
        jsonStr = String(row[descIndex] || '');
        if (descIndex === 4) {
          // โครงสร้าง 7 คอลัมน์ (A:ID, B:Photo, C:Name, D:Vehicle, E:Descriptor, F:Date, G:DriveLink)
          driverId  = String(row[0] || '');
          name      = String(row[2] || '');
          vehicleNo = String(row[3] || '');
        } else if (descIndex === 3) {
          // โครงสร้าง 5 คอลัมน์เดิม (A:ID, B:Name, C:Vehicle, D:Descriptor, E:Date)
          driverId  = String(row[0] || '');
          name      = String(row[1] || '');
          vehicleNo = String(row[2] || '');
        } else if (descIndex === 6) {
          // โครงสร้าง 8 คอลัมน์เดิม
          driverId  = String(row[0] || '');
          name      = String(row[1] || '');
          vehicleNo = String(row[3] || '');
        } else {
          name      = String(row[0] || '');
          driverId  = '-';
          vehicleNo = '-';
        }

        if (name && jsonStr) {
          try {
            const rawDesc = JSON.parse(jsonStr);
            // บีบอัดทศนิยมให้เหลือ 4 ตำแหน่ง เพื่อลดขนาดข้อมูลลง 60% ทำให้โหลดเร็วขึ้นมากและพอดีกับ CacheService
            const compactDesc = Array.isArray(rawDesc) ? rawDesc.map(function(v) { return Math.round(v * 10000) / 10000; }) : rawDesc;
            users.push({
              label: name,
              driverId: driverId,
              name: name,
              vehicleNo: vehicleNo,
              descriptor: compactDesc
            });
          } catch (e) {}
        }
      }
    }

    try {
      const jsonToCache = JSON.stringify(users);
      if (jsonToCache.length < 100000) {
        cache.put('KNOWN_FACES_DATA_V65', jsonToCache, 21600); // แคชบนเซิร์ฟเวอร์นาน 6 ชม.
      }
    } catch (e) {}

    return users;
  } catch (err) {
    return [];
  }
}

// ============================================================
// 2. บันทึกเวลาและการตัดอ้อย (Attendance Sheet พร้อมรูปถ่ายตอนสแกน)
// โครงสร้าง: Driver ID | รูปถ่ายสแกน | ชื่อ-นามสกุล | เบอร์รถตัด | กิจกรรม/สถานะงาน | เวลา | วันที่ | Latitude | Longitude | Google Maps Link | ลิงก์รูปภาพ Drive
// ============================================================
function logAttendance(data) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(12000);

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName('Attendance');
    if (!sheet) {
      setupAllSheets(true);
      sheet = ss.getSheetByName('Attendance');
    }

    const now = new Date();
    const dateStr = Utilities.formatDate(now, Session.getScriptTimeZone(), 'd/M/yyyy');
    const timeStr = Utilities.formatDate(now, Session.getScriptTimeZone(), 'HH:mm:ss');

    const driverId  = data.driverId || '-';
    const name      = data.name || '-';
    const vehicleNo = data.vehicleNo || '-';
    const workType  = data.workType || '🟢 สแกนลงเวลาเข้างาน';
    const lat       = data.lat || '';
    const lng       = data.lng || '';
    const mapLink   = (lat && lng) ? `https://www.google.com/maps?q=${lat},${lng}` : '';

    // บันทึกรูปถ่ายสดตอนสแกนหน้าลง Google Drive
    const photoResult = saveBase64ImageToDrive(data.imageBase64, 'Scan_' + driverId + '_' + name, 'FaceScan_Attendance_Photos');

    sheet.appendRow([
      "'" + driverId,
      photoResult.formula, // แสดงรูปตอนสแกนสดในเซลล์ผ่าน =IMAGE()
      name,
      "'" + vehicleNo,
      workType,
      timeStr,
      "'" + dateStr,
      lat || '-',
      lng || '-',
      mapLink,
      photoResult.viewUrl
    ]);

    const lastRow = sheet.getLastRow();
    sheet.setRowHeight(lastRow, 60);

    return { 
      success: true, 
      message: 'บันทึกเวลาและภาพถ่ายสแกนสำเร็จ',
      driverName: name,
      vehicleNo: vehicleNo,
      workType: workType,
      time: timeStr
    };
  } catch (err) {
    return { success: false, message: 'บันทึกล้มเหลว: ' + err.toString() };
  } finally {
    lock.releaseLock();
  }
}

function clearServerCache() {
  try {
    const cache = CacheService.getScriptCache();
    cache.remove('KNOWN_FACES_DATA_V65');
  } catch (e) {}
}

// ดูประวัติ 10 รายการล่าสุด
function getRecentLogs() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Attendance');
    if (!sheet) return [];

    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) return [];

    let logs = [];
    const max = Math.min(10, data.length - 1);
    for (let i = data.length - 1; i >= data.length - max; i--) {
      const r = data[i];
      logs.push({
        driverId: r[0],
        name: r[2],
        vehicleNo: r[3],
        workType: r[4],
        time: r[5],
        date: r[6]
      });
    }
    return logs;
  } catch (e) {
    return [];
  }
}

// ============================================================
// ⚡ ตัว Setup ตารางอัตโนมัติ (Users & Attendance พร้อมคอลัมน์รูปภาพ)
// ============================================================
function setupAllSheets(isApiCall) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    // --------------------------------------------------------
    // 1. Users Sheet (Driver ID | รูปถ่ายใบหน้า | ชื่อ-นามสกุล | เบอร์รถตัด | Face Descriptor | วันที่ลงทะเบียน | ลิงก์รูปภาพ Drive)
    // --------------------------------------------------------
    let userSheet = ss.getSheetByName('Users');
    if (!userSheet) userSheet = ss.insertSheet('Users');

    const userHeaders = ['Driver ID', 'รูปถ่ายใบหน้า', 'ชื่อ-นามสกุล', 'เบอร์รถตัด', 'Face Descriptor', 'วันที่ลงทะเบียน', 'ลิงก์รูปภาพ Drive'];
    userSheet.getRange(1, 1, 1, userHeaders.length).setValues([userHeaders]);
    userSheet.getRange('A1:G1')
      .setFontWeight('bold')
      .setBackground('#059669')
      .setFontColor('#ffffff')
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle');
    userSheet.setRowHeight(1, 36);
    userSheet.setFrozenRows(1);

    userSheet.setColumnWidth(1, 120); // A: Driver ID
    userSheet.setColumnWidth(2, 90);  // B: Photo (=IMAGE)
    userSheet.setColumnWidth(3, 200); // C: Name
    userSheet.setColumnWidth(4, 150); // D: Vehicle No
    userSheet.setColumnWidth(5, 120); // E: Descriptor
    userSheet.setColumnWidth(6, 160); // F: Reg Date
    userSheet.setColumnWidth(7, 220); // G: Drive URL

    userSheet.getRange('A:A').setHorizontalAlignment('center');
    userSheet.getRange('B:B').setHorizontalAlignment('center');
    userSheet.getRange('D:D').setHorizontalAlignment('center');
    userSheet.getRange('F:F').setHorizontalAlignment('center');
    userSheet.getRange('E:E').setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);

    // --------------------------------------------------------
    // 2. Attendance Sheet
    // (Driver ID | รูปถ่ายสแกน | ชื่อ-นามสกุล | เบอร์รถตัด | กิจกรรม/สถานะงาน | เวลา | วันที่ | Latitude | Longitude | Google Maps Link | ลิงก์รูปภาพ Drive)
    // --------------------------------------------------------
    let attSheet = ss.getSheetByName('Attendance');
    if (!attSheet) attSheet = ss.insertSheet('Attendance');

    const attHeaders = [
      'Driver ID',
      'รูปถ่ายสแกน',
      'ชื่อ-นามสกุล',
      'เบอร์รถตัด',
      'กิจกรรม/สถานะงาน',
      'เวลา',
      'วันที่',
      'Latitude',
      'Longitude',
      'Google Maps Link',
      'ลิงก์รูปภาพ Drive'
    ];
    attSheet.getRange(1, 1, 1, attHeaders.length).setValues([attHeaders]);
    attSheet.getRange('A1:K1')
      .setFontWeight('bold')
      .setBackground('#059669')
      .setFontColor('#ffffff')
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle');
    attSheet.setRowHeight(1, 36);
    attSheet.setFrozenRows(1);

    attSheet.setColumnWidth(1, 120); // A: Driver ID
    attSheet.setColumnWidth(2, 90);  // B: Scan Photo (=IMAGE)
    attSheet.setColumnWidth(3, 190); // C: Name
    attSheet.setColumnWidth(4, 140); // D: Vehicle No
    attSheet.setColumnWidth(5, 170); // E: Work Type
    attSheet.setColumnWidth(6, 100); // F: Time
    attSheet.setColumnWidth(7, 110); // G: Date
    attSheet.setColumnWidth(8, 110); // H: Lat
    attSheet.setColumnWidth(9, 110); // I: Lng
    attSheet.setColumnWidth(10, 220); // J: Maps Link
    attSheet.setColumnWidth(11, 220); // K: Drive URL

    attSheet.getRange('A:B').setHorizontalAlignment('center');
    attSheet.getRange('D:I').setHorizontalAlignment('center');

    // --------------------------------------------------------
    // 3. Config Sheet (LINE Token & Admin User ID)
    // --------------------------------------------------------
    setupConfigSheet(ss);

    // ลบชีตส่วนเกินถ้ามี
    const defaultSheet = ss.getSheetByName('Sheet1') || ss.getSheetByName('แผ่นงาน1');
    if (defaultSheet && defaultSheet.getLastRow() === 0 && ss.getSheets().length > 1) {
      try { ss.deleteSheet(defaultSheet); } catch (e) {}
    }

    clearServerCache();

    if (!isApiCall) {
      SpreadsheetApp.getUi().alert('✅ ติดตั้งและจัดรูปแบบตารางเรียบร้อยแล้ว!\n\n📋 สร้าง 3 ชีตหลัก:\n1. Users (ทะเบียนคนขับ + รูปถ่าย)\n2. Attendance (บันทึกเวลา + รูปถ่ายสแกนสด + GPS)\n3. Config (ตั้งค่าระบบแจ้งเตือน LINE สำหรับธุรการ)');
    }

    return { 
      success: true, 
      message: 'สร้างและจัดโครงสร้างตาราง Users และ Attendance เรียบร้อยแล้ว' 
    };

  } catch (err) {
    if (!isApiCall) {
      SpreadsheetApp.getUi().alert('❌ เกิดข้อผิดพลาด: ' + err.toString());
    }
    return { success: false, message: 'เกิดข้อผิดพลาดในการ Setup: ' + err.toString() };
  } finally {
    lock.releaseLock();
  }
}

// เพิ่มข้อมูลตัวอย่างคนขับ
function addSampleDriver() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('Users');
  if (!sheet) {
    setupAllSheets(true);
    sheet = ss.getSheetByName('Users');
  }

  const sampleDate = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'd/M/yyyy HH:mm:ss');
  sheet.appendRow([
    "'DRV-001",
    '-',
    'สมชาย มุ่งมั่น (ตัวอย่าง)',
    "'รถตัดเบอร์ 01",
    '[]',
    "'" + sampleDate,
    '-'
  ]);

  clearServerCache();
  SpreadsheetApp.getUi().alert('✅ เพิ่มข้อมูลคนขับตัวอย่าง (DRV-001) เรียบร้อย!');
}

function clearAttendanceLogs() {
  const ui = SpreadsheetApp.getUi();
  const response = ui.alert('ยืนยันการล้างข้อมูล', 'คุณแน่ใจหรือไม่ว่าต้องการล้างข้อมูลประวัติลงเวลาทั้งหมดในชีต Attendance?', ui.ButtonSet.YES_NO);
  
  if (response === ui.Button.YES) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName('Attendance');
    if (sheet && sheet.getLastRow() > 1) {
      sheet.deleteRows(2, sheet.getLastRow() - 1);
      ui.alert('🧹 ล้างประวัติการลงเวลาเรียบร้อยแล้ว');
    } else {
      ui.alert('ℹ️ ไม่มีข้อมูลประวัติที่ต้องล้าง');
    }
  }
}

function showHelpDialog() {
  const ui = SpreadsheetApp.getUi();
  const msg = '🚜 ระบบบันทึกเวลาพนักงานขับรถตัดอ้อย (Smart Harvest 24/7)\n\n' +
              '⚡ เปิดให้สแกนตลอดเวลา 24 ชม. ไม่จำกัดเวลา โหลดเร็วทันท่วงที\n' +
              '📸 บันทึกรูปถ่ายใบหน้าและแสดงในชีตด้วยสูตร =IMAGE()\n' +
              '📍 บันทึกพิกัดดาวเทียม GPS จริงจากเครื่อง\n\n' +
              '📌 ขั้นตอนการเชื่อมต่อระบบ:\n' +
              '1. ไปที่เมนู การทำให้ใช้งานได้ (Deploy) > การทำให้ใช้งานได้รายการใหม่ (New deployment)\n' +
              '2. เลือกประเภท "เว็บแอป" (Web app)\n' +
              '3. ดำเนินการในฐานะ: "ฉัน" (Me)\n' +
              '4. ผู้มีสิทธิ์เข้าถึง: "ทุกคน" (Anyone)\n' +
              '5. คัดลอก Web App URL ไปใส่ในไฟล์ js/api-config.js';
  ui.alert(msg);
}

// ============================================================
// ⚙️ 3. จัดการชีต Config และการตั้งค่าระบบ LINE
// ============================================================
function setupConfigSheet(ss) {
  if (!ss) ss = SpreadsheetApp.getActiveSpreadsheet();
  let cfgSheet = ss.getSheetByName('Config');
  if (!cfgSheet) cfgSheet = ss.insertSheet('Config');

  const headers = ['รายการตั้งค่า (Setting)', 'ค่าที่ระบุ (Value)', 'คำอธิบาย (Description)'];
  cfgSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  cfgSheet.getRange('A1:C1')
    .setFontWeight('bold')
    .setBackground('#15803d')
    .setFontColor('#ffffff')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');
  cfgSheet.setRowHeight(1, 36);
  cfgSheet.setFrozenRows(1);

  cfgSheet.setColumnWidth(1, 250); // A: Setting Key
  cfgSheet.setColumnWidth(2, 380); // B: Setting Value
  cfgSheet.setColumnWidth(3, 420); // C: Description

  const existingValues = cfgSheet.getDataRange().getValues();
  const existingKeys = existingValues.slice(1).map(r => String(r[0]).trim());

  const defaultSettings = [
    ['LINE_CHANNEL_ACCESS_TOKEN', '', 'Channel Access Token (Long-lived) จาก LINE Developers Console'],
    ['LINE_ADMIN_USER_ID', '', 'รหัส LINE User ID ของธุรการคนเดียวที่ต้องการให้ส่งแจ้งเตือน (ขึ้นต้นด้วย U...)'],
    ['TARGET_DRIVERS_COUNT', '81', 'จำนวนพนักงานขับรถตัดทั้งหมดเป้าหมาย (หากเว้นว่างจะนับจากชีต Users อัตโนมัติ)'],
    ['DAILY_REPORT_HOUR', '8', 'เวลาส่งรายงานตอนเช้า (ระบุเป็นชั่วโมง เช่น 8 คือ 08:00 น.)'],
    ['SCAN_START_TIME', '00:00', 'เวลาเปิดให้สแกนหน้าได้ (รูปแบบ HH:mm เช่น 06:00 หรือ 00:00 สำหรับเปิดตลอด)'],
    ['SCAN_END_TIME', '23:59', 'เวลาปิดสแกนหน้า (รูปแบบ HH:mm เช่น 18:00 หรือ 23:59 สำหรับเปิดตลอด)']
  ];

  defaultSettings.forEach(setting => {
    if (existingKeys.indexOf(setting[0]) === -1) {
      cfgSheet.appendRow(setting);
    }
  });

  return cfgSheet;
}

function getConfigValue(key, defaultValue) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Config');
    if (!sheet) return defaultValue || '';
    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() === key) {
        const raw = data[i][1];
        if (raw instanceof Date) {
          return Utilities.formatDate(raw, Session.getScriptTimeZone(), 'HH:mm');
        }
        const val = String(raw).trim();
        return val !== '' ? val : (defaultValue || '');
      }
    }
  } catch (e) {}
  return defaultValue || '';
}

// ============================================================
// 📊 4. ระบบส่งรายงานสรุปยอดสแกนหน้าประจำวันเข้า LINE ของธุรการ
// ============================================================
function manualSendDailyReport() {
  sendDailyAttendanceReport(null, true);
}

function sendDailyAttendanceReport(targetUserId, isManual) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = (isManual && SpreadsheetApp.getUi) ? SpreadsheetApp.getUi() : null;

  const token = getConfigValue('LINE_CHANNEL_ACCESS_TOKEN');
  const adminId = targetUserId || getConfigValue('LINE_ADMIN_USER_ID');

  if (!token) {
    if (ui) ui.alert('⚠️ ยังไม่ได้ระบุ LINE_CHANNEL_ACCESS_TOKEN ในชีต Config\nกรุณานำ Token จาก LINE Developers Console มาใส่ที่ช่อง B2 ในชีต Config ครับ');
    return { success: false, message: 'Missing token' };
  }
  if (!adminId) {
    if (ui) ui.alert('⚠️ ยังไม่ได้ระบุ LINE_ADMIN_USER_ID ในชีต Config\nกรุณานำรหัส User ID ของธุรการ (ขึ้นต้นด้วย U...) มาใส่ที่ช่อง B3 ในชีต Config ครับ');
    return { success: false, message: 'Missing admin User ID' };
  }

  // 1. ดึงรายชื่อพนักงานขับทั้งหมดจากชีต Users (เช่น 81 คน)
  const userSheet = ss.getSheetByName('Users');
  const allDrivers = [];
  if (userSheet && userSheet.getLastRow() > 1) {
    const userData = userSheet.getDataRange().getValues();
    for (let i = 1; i < userData.length; i++) {
      const row = userData[i];
      const driverId = String(row[0] || '').trim();
      const name = String(row[2] || '').trim();
      const vehicleNo = String(row[3] || '').trim();
      if (name && name !== '-' && !name.includes('ตัวอย่าง')) {
        allDrivers.push({
          driverId: driverId,
          name: name,
          vehicleNo: vehicleNo || '-'
        });
      }
    }
  }

  const configuredTarget = parseInt(getConfigValue('TARGET_DRIVERS_COUNT', '0'), 10);
  const totalDriversCount = configuredTarget > 0 ? configuredTarget : (allDrivers.length > 0 ? allDrivers.length : 81);

  // 2. ดึงข้อมูลการสแกนของวันนี้จากชีต Attendance
  const tz = Session.getScriptTimeZone();
  const now = new Date();
  const todayStr = Utilities.formatDate(now, tz, 'd/M/yyyy');
  const timeFormatted = Utilities.formatDate(now, tz, 'HH:mm');

  const attSheet = ss.getSheetByName('Attendance');
  const scannedDriverMap = {};

  if (attSheet && attSheet.getLastRow() > 1) {
    const attData = attSheet.getDataRange().getValues();
    for (let i = 1; i < attData.length; i++) {
      const row = attData[i];
      const driverId = String(row[0] || '').trim();
      const name = String(row[2] || '').trim();
      const timeStr = String(row[5] || '').trim();
      const dateStr = String(row[6] || '').trim();

      // ตรวจสอบว่าเป็นวันที่ของวันนี้
      if (dateStr === todayStr) {
        // กรองเวลา 00:01 ถึง 08:00 น. (หรือเวลาปัจจุบันถ้าเป็นการกดดูเอง)
        let isEligibleTime = true;
        if (!isManual && timeStr) {
          const parts = timeStr.split(':');
          if (parts.length >= 2) {
            const hour = parseInt(parts[0], 10);
            if (hour > 8) isEligibleTime = false; // เฉพาะรอบเช้าถึง 08:00 น.
          }
        }

        if (isEligibleTime) {
          const key = driverId || name;
          if (!scannedDriverMap[key]) {
            scannedDriverMap[key] = {
              driverId: driverId,
              name: name,
              time: timeStr
            };
          }
        }
      }
    }
  }

  const scannedCount = Object.keys(scannedDriverMap).length;
  const missingDrivers = [];

  allDrivers.forEach(driver => {
    const key = driver.driverId || driver.name;
    if (!scannedDriverMap[key]) {
      missingDrivers.push(driver);
    }
  });

  const missingCount = Math.max(0, totalDriversCount - scannedCount);
  const percentScanned = totalDriversCount > 0 ? ((scannedCount / totalDriversCount) * 100).toFixed(1) : '0';

  // 3. สร้างข้อความ LINE Flex Message สวยงาม
  const flexMessage = buildAttendanceFlexMessage({
    todayStr: todayStr,
    timeFormatted: timeFormatted,
    totalDriversCount: totalDriversCount,
    scannedCount: scannedCount,
    missingCount: missingCount,
    percentScanned: percentScanned,
    missingDrivers: missingDrivers,
    spreadsheetUrl: ss.getUrl()
  });

  // 4. ส่งข้อความเข้า LINE ของธุรการคนเดียว
  try {
    const options = {
      method: 'post',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + token
      },
      payload: JSON.stringify({
        to: adminId,
        messages: [flexMessage]
      }),
      muteHttpExceptions: true
    };

    const res = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', options);
    const resCode = res.getResponseCode();

    if (resCode === 200) {
      if (ui) {
        ui.alert('✅ ส่งรายงานยอดสแกนประจำวันเข้า LINE ของธุรการเรียบร้อยแล้ว!\n\n' +
                 '📊 สรุปยอดวันนี้:\n' +
                 `- พนักงานทั้งหมด: ${totalDriversCount} ท่าน\n` +
                 `- สแกนแล้ว: ${scannedCount} ท่าน (${percentScanned}%)\n` +
                 `- ยังไม่สแกน: ${missingCount} ท่าน`);
      }
      return { success: true, scanned: scannedCount, missing: missingCount };
    } else {
      const errText = res.getContentText();
      if (ui) ui.alert('❌ ส่ง LINE ไม่สำเร็จ (Code ' + resCode + '):\n' + errText);
      return { success: false, error: errText };
    }
  } catch (err) {
    if (ui) ui.alert('❌ เกิดข้อผิดพลาดในการส่ง LINE:\n' + err.toString());
    return { success: false, error: err.toString() };
  }
}

// ------------------------------------------------------------
// สร้างข้อความ LINE Flex Message
// ------------------------------------------------------------
function buildAttendanceFlexMessage(info) {
  const missingItems = [];
  const displayLimit = 25;
  const listToShow = info.missingDrivers.slice(0, displayLimit);

  if (info.missingDrivers.length === 0) {
    missingItems.push({
      type: "box",
      layout: "horizontal",
      contents: [
        { type: "text", text: "🎉 ยอดเยี่ยม! พนักงานขับรถสแกนครบ 100% ทุกท่าน", size: "sm", color: "#15803d", weight: "bold" }
      ]
    });
  } else {
    listToShow.forEach((d, idx) => {
      missingItems.push({
        type: "box",
        layout: "horizontal",
        paddingBottom: "4px",
        contents: [
          {
            type: "text",
            text: (idx + 1) + ". " + d.name,
            size: "sm",
            color: "#334155",
            flex: 6,
            weight: "medium"
          },
          {
            type: "text",
            text: d.vehicleNo ? ("🚜 " + d.vehicleNo) : "-",
            size: "xs",
            color: "#d97706",
            align: "end",
            flex: 4,
            weight: "bold"
          }
        ]
      });
    });

    if (info.missingDrivers.length > displayLimit) {
      missingItems.push({
        type: "text",
        text: `...และอีก ${info.missingDrivers.length - displayLimit} ท่าน (ดูต่อในชีต)`,
        size: "xs",
        color: "#94a3b8",
        align: "center",
        margin: "sm"
      });
    }
  }

  return {
    type: "flex",
    altText: `🚜 รายงานยอดสแกนหน้ารถตัดอ้อย (${info.scannedCount}/${info.totalDriversCount} คน)`,
    contents: {
      type: "bubble",
      size: "giga",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#15803d",
        paddingAll: "18px",
        contents: [
          {
            type: "text",
            text: "🚜 สรุปยอดสแกนหน้ารถตัดอ้อย",
            weight: "bold",
            color: "#ffffff",
            size: "lg"
          },
          {
            type: "text",
            text: `ประจำวันที่ ${info.todayStr} (เวลาส่ง ${info.timeFormatted} น.)`,
            color: "#dcfce7",
            size: "xs",
            margin: "xs"
          }
        ]
      },
      body: {
        type: "box",
        layout: "vertical",
        paddingAll: "18px",
        spacing: "md",
        contents: [
          // กล่อง 3 ตัวเลขสถิติ
          {
            type: "box",
            layout: "horizontal",
            backgroundColor: "#f8fafc",
            cornerRadius: "14px",
            paddingAll: "12px",
            contents: [
              {
                type: "box",
                layout: "vertical",
                alignItems: "center",
                contents: [
                  { type: "text", text: "พนักงานทั้งหมด", size: "xxs", color: "#64748b" },
                  { type: "text", text: info.totalDriversCount + " คน", weight: "bold", size: "md", color: "#0f172a" }
                ]
              },
              {
                type: "box",
                layout: "vertical",
                alignItems: "center",
                contents: [
                  { type: "text", text: "สแกนแล้ว", size: "xxs", color: "#15803d" },
                  { type: "text", text: info.scannedCount + " คน", weight: "bold", size: "md", color: "#15803d" },
                  { type: "text", text: `(${info.percentScanned}%)`, size: "xxs", color: "#15803d" }
                ]
              },
              {
                type: "box",
                layout: "vertical",
                alignItems: "center",
                contents: [
                  { type: "text", text: "ยังไม่สแกน", size: "xxs", color: "#dc2626" },
                  { type: "text", text: info.missingCount + " คน", weight: "bold", size: "md", color: "#dc2626" }
                ]
              }
            ]
          },
          // หัวข้อรายชื่อที่ยังไม่สแกน
          {
            type: "box",
            layout: "horizontal",
            margin: "lg",
            contents: [
              {
                type: "text",
                text: "📋 รายชื่อคนที่ยังไม่สแกน (ขาดงาน/เข้าสาย):",
                weight: "bold",
                size: "sm",
                color: "#b91c1c"
              }
            ]
          },
          // รายชื่อ
          {
            type: "box",
            layout: "vertical",
            backgroundColor: "#fff5f5",
            cornerRadius: "12px",
            paddingAll: "12px",
            contents: missingItems
          }
        ]
      },
      footer: {
        type: "box",
        layout: "vertical",
        paddingAll: "14px",
        contents: [
          {
            type: "button",
            style: "primary",
            color: "#15803d",
            height: "sm",
            action: {
              type: "uri",
              label: "📊 เปิดดูตารางใน Google Sheets",
              uri: info.spreadsheetUrl
            }
          }
        ]
      }
    }
  };
}

// ------------------------------------------------------------
// ⏰ 5. ตั้งเวลา Trigger ส่งรายงานอัตโนมัติ 08:00 น. ทุกวัน
// ------------------------------------------------------------
function setupDailyTrigger8AM() {
  const ui = SpreadsheetApp.getUi();
  try {
    const triggers = ScriptApp.getProjectTriggers();
    for (let i = 0; i < triggers.length; i++) {
      if (triggers[i].getHandlerFunction() === 'sendDailyAttendanceReport') {
        ScriptApp.deleteTrigger(triggers[i]);
      }
    }

    ScriptApp.newTrigger('sendDailyAttendanceReport')
      .timeBased()
      .everyDays(1)
      .atHour(8)
      .create();

    ui.alert('⏰ ติดตั้งระบบส่งรายงานอัตโนมัติสำเร็จ!\n\nระบบจะส่งรายงานสรุปยอดสแกนหน้าเข้า LINE ส่วนตัวของธุรการทุกวันเวลาประมาณ 08:00 น.');
  } catch (err) {
    ui.alert('❌ เกิดข้อผิดพลาดในการตั้งเวลา: ' + err.toString());
  }
}

// ------------------------------------------------------------
// 💬 6. จัดการ Webhook ตอบกลับเมื่อธุรการพิมพ์ "สรุป" ใน LINE
// ------------------------------------------------------------
function handleLineWebhook(data) {
  const token = getConfigValue('LINE_CHANNEL_ACCESS_TOKEN');
  if (!token) return;

  data.events.forEach(event => {
    if (event.type === 'message' && event.message && event.message.type === 'text') {
      const userText = event.message.text.trim();
      if (userText === 'สรุป' || userText === 'ยอด' || userText === 'รายงาน') {
        sendDailyAttendanceReport(event.source.userId, false);
      }
    }
  });
}
