/**
 * Google Apps Script - Food Ordering Web App Backend
 * เชื่อมต่อ Google Sheets สำหรับระบบสั่งอาหารและ Dashboard ร้านค้า
 */

// ชื่อแท็บของแผ่นงานใน Google Sheets
var SHEET_MENU = "Menu";
var SHEET_ORDERS = "Orders";
var SHEET_ORDER_DETAILS = "OrderDetails";

/**
 * ฟังก์ชันเริ่มต้นสร้างหัวตารางอัตโนมัติ (รันครั้งแรกเมื่อสร้าง Sheet ใหม่)
 */
function initialSetup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  
  // 1. สร้างแท็บ Menu
  var menuSheet = ss.getSheetByName(SHEET_MENU) || ss.insertSheet(SHEET_MENU);
  if (menuSheet.getLastRow() === 0) {
    menuSheet.appendRow(["id", "name", "category", "price", "image", "description", "isAvailable"]);
    // ข้อมูลเริ่มต้นให้ตรงกับไฟล์รูปในโฟลเดอร์ image
    menuSheet.appendRow(["M001", "ส้มตำไทยไข่เค็ม", "ส้มตำ", 65, "somtum.jpg", "ส้มตำไทยรสเด็ด ครบรส เปรี้ยว หวาน เค็ม เผ็ดกำลังดี", true]);
    menuSheet.appendRow(["M002", "ไก่ย่างสมุนไพรสูตรเด็ด", "ย่าง/ทอด", 95, "kai.jpg", "ไก่ย่างหมักสมุนไพร หนังกรอบเนื้อนุ่ม เสิร์ฟพร้อมน้ำจิ้มแจ่ว", true]);
    menuSheet.appendRow(["M003", "ลาบหมูแซ่บ", "ลาบ/น้ำตก", 75, "lab.jpg", "ลาบหมูสับ ปรุงรสด้วยข้าวคั่วและพริกป่นหอมๆ แซ่บถึงใจ", true]);
    menuSheet.appendRow(["M004", "คอหมูย่างฉ่ำๆ", "ย่าง/ทอด", 90, "pig.jpg", "คอหมูย่างนุ่มฉ่ำ ย่างเตาถ่านหอมละมุน เสิร์ฟคู่แจ่วมะขาม", true]);
    menuSheet.appendRow(["M005", "ข้าวเหนียวนุ่มร้อนๆ", "ข้าว/เครื่องดื่ม", 15, "kaow.jpg", "ข้าวเหนียวเขี้ยวงู นึ่งร้อนๆ นุ่มอร่อยตลอดวัน", true]);
    menuSheet.setFrozenRows(1);
  }
  
  // 2. สร้างแท็บ Orders
  var ordersSheet = ss.getSheetByName(SHEET_ORDERS) || ss.insertSheet(SHEET_ORDERS);
  if (ordersSheet.getLastRow() === 0) {
    ordersSheet.appendRow(["orderId", "timestamp", "tableNo", "customerName", "itemsSummary", "totalPrice", "status", "notes"]);
    ordersSheet.setFrozenRows(1);
  }
  
  // 3. สร้างแท็บ OrderDetails
  var detailsSheet = ss.getSheetByName(SHEET_ORDER_DETAILS) || ss.insertSheet(SHEET_ORDER_DETAILS);
  if (detailsSheet.getLastRow() === 0) {
    detailsSheet.appendRow(["orderId", "menuId", "menuName", "qty", "pricePerUnit", "subtotal", "notes"]);
    detailsSheet.setFrozenRows(1);
  }
}

/**
 * จัดการ HTTP GET Request
 */
function doGet(e) {
  var lock = LockService.getScriptLock();
  lock.tryLock(10000);
  try {
    var params = e ? e.parameter : {};
    var action = params.action || "getMenu";
    
    if (action === "getMenu") {
      return jsonResponse(getMenuData());
    } else if (action === "getOrders") {
      var statusFilter = params.status || "ALL";
      return jsonResponse(getOrdersData(statusFilter));
    } else if (action === "getOrderStatus") {
      var orderId = params.orderId;
      return jsonResponse(getOrderStatusData(orderId));
    } else if (action === "init") {
      initialSetup();
      return jsonResponse({ success: true, message: "Initial setup completed successfully." });
    }
    
    return jsonResponse({ success: false, error: "Invalid action" });
  } catch (err) {
    return jsonResponse({ success: false, error: err.toString() });
  } finally {
    lock.releaseLock();
  }
}

/**
 * จัดการ HTTP POST Request
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.tryLock(15000);
  try {
    var requestData = {};
    if (e && e.postData && e.postData.contents) {
      try {
        requestData = JSON.parse(e.postData.contents);
      } catch (err) {
        requestData = e.parameter || {};
      }
    } else if (e && e.parameter) {
      requestData = e.parameter;
    }
    
    var action = requestData.action || "";
    
    if (action === "createOrder") {
      return jsonResponse(createOrder(requestData));
    } else if (action === "updateStatus") {
      return jsonResponse(updateOrderStatus(requestData.orderId, requestData.status));
    }
    
    return jsonResponse({ success: false, error: "Unknown POST action: " + action });
  } catch (err) {
    return jsonResponse({ success: false, error: err.toString() });
  } finally {
    lock.releaseLock();
  }
}

/**
 * ดึงรายการเมนูอาหาร
 */
function getMenuData() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_MENU);
  if (!sheet) {
    initialSetup();
    sheet = ss.getSheetByName(SHEET_MENU);
  }
  
  var rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return { success: true, data: [] };
  
  var menuList = [];
  
  for (var i = 1; i < rows.length; i++) {
    var row = rows[i];
    var isAvailable = (row[6] === true || row[6] === "TRUE" || row[6] === "true" || row[6] === 1);
    if (isAvailable) {
      menuList.push({
        id: String(row[0]),
        name: String(row[1]),
        category: String(row[2]),
        price: Number(row[3]) || 0,
        image: String(row[4] || ""),
        description: String(row[5] || ""),
        isAvailable: isAvailable
      });
    }
  }
  
  return { success: true, data: menuList };
}

/**
 * ดึงรายการออเดอร์ทั้งหมดสำหรับ Dashboard
 */
function getOrdersData(statusFilter) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_ORDERS);
  var detailsSheet = ss.getSheetByName(SHEET_ORDER_DETAILS);
  
  if (!sheet) return { success: true, data: [] };
  
  var rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return { success: true, data: [] };
  
  var detailsMap = {};
  if (detailsSheet && detailsSheet.getLastRow() > 1) {
    var detailRows = detailsSheet.getDataRange().getValues();
    for (var d = 1; d < detailRows.length; d++) {
      var dRow = detailRows[d];
      var oId = String(dRow[0]);
      if (!detailsMap[oId]) detailsMap[oId] = [];
      detailsMap[oId].push({
        menuId: String(dRow[1]),
        menuName: String(dRow[2]),
        qty: Number(dRow[3]) || 0,
        pricePerUnit: Number(dRow[4]) || 0,
        subtotal: Number(dRow[5]) || 0,
        notes: String(dRow[6] || "")
      });
    }
  }
  
  var orders = [];
  for (var i = rows.length - 1; i >= 1; i--) {
    var row = rows[i];
    var orderId = String(row[0]);
    var status = String(row[6] || "PENDING").toUpperCase();
    
    if (statusFilter && statusFilter !== "ALL" && status !== statusFilter.toUpperCase()) {
      continue;
    }
    
    orders.push({
      orderId: orderId,
      timestamp: row[1],
      tableNo: String(row[2]),
      customerName: String(row[3] || ""),
      itemsSummary: String(row[4] || ""),
      totalPrice: Number(row[5]) || 0,
      status: status,
      notes: String(row[7] || ""),
      items: detailsMap[orderId] || []
    });
  }
  
  return { success: true, data: orders };
}

/**
 * ตรวจสอบสถานะออเดอร์เฉพาะรายการ
 */
function getOrderStatusData(orderId) {
  if (!orderId) return { success: false, error: "Missing orderId" };
  
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_ORDERS);
  if (!sheet) return { success: false, error: "Orders sheet not found" };
  
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(orderId)) {
      return {
        success: true,
        data: {
          orderId: String(rows[i][0]),
          timestamp: rows[i][1],
          tableNo: String(rows[i][2]),
          customerName: String(rows[i][3]),
          itemsSummary: String(rows[i][4]),
          totalPrice: Number(rows[i][5]),
          status: String(rows[i][6]),
          notes: String(rows[i][7])
        }
      };
    }
  }
  return { success: false, error: "Order not found" };
}

/**
 * สร้างคำสั่งซื้อใหม่
 */
function createOrder(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var ordersSheet = ss.getSheetByName(SHEET_ORDERS) || ss.insertSheet(SHEET_ORDERS);
  var detailsSheet = ss.getSheetByName(SHEET_ORDER_DETAILS) || ss.insertSheet(SHEET_ORDER_DETAILS);
  
  var now = new Date();
  var dateStr = Utilities.formatDate(now, "Asia/Bangkok", "yyyyMMdd");
  var timeFormatted = Utilities.formatDate(now, "Asia/Bangkok", "yyyy-MM-dd HH:mm:ss");
  
  var randomSuffix = Math.floor(1000 + Math.random() * 9000);
  var orderId = "ORD-" + dateStr + "-" + randomSuffix;
  
  var tableNo = data.tableNo || "กลับบ้าน";
  var customerName = data.customerName || "ลูกค้าทั่วไป";
  var notes = data.notes || "";
  var items = data.items || [];
  
  var totalPrice = 0;
  var itemsSummaryArr = [];
  
  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    var qty = Number(item.qty) || 1;
    var price = Number(item.price) || 0;
    var subtotal = qty * price;
    totalPrice += subtotal;
    
    itemsSummaryArr.push(item.name + " (" + qty + ")");
    
    detailsSheet.appendRow([
      orderId,
      item.id || "",
      item.name || "",
      qty,
      price,
      subtotal,
      item.notes || ""
    ]);
  }
  
  var itemsSummary = itemsSummaryArr.join(", ");
  var status = "PENDING";
  
  ordersSheet.appendRow([
    orderId,
    timeFormatted,
    tableNo,
    customerName,
    itemsSummary,
    totalPrice,
    status,
    notes
  ]);
  
  return {
    success: true,
    orderId: orderId,
    timestamp: timeFormatted,
    totalPrice: totalPrice,
    status: status,
    message: "สั่งอาหารเรียบร้อยแล้ว"
  };
}

/**
 * อัปเดตสถานะออเดอร์
 */
function updateOrderStatus(orderId, newStatus) {
  if (!orderId || !newStatus) {
    return { success: false, error: "Missing orderId or status" };
  }
  
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_ORDERS);
  if (!sheet) return { success: false, error: "Orders sheet not found" };
  
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(orderId)) {
      sheet.getRange(i + 1, 7).setValue(newStatus.toUpperCase());
      return {
        success: true,
        orderId: orderId,
        newStatus: newStatus.toUpperCase(),
        message: "Status updated to " + newStatus.toUpperCase()
      };
    }
  }
  
  return { success: false, error: "Order not found: " + orderId };
}

/**
 * Utility คืนค่า JSON Response พร้อม CORS Header
 */
function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
