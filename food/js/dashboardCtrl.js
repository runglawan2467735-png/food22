/**
 * Restaurant Staff Dashboard Controller
 */

app.controller('DashboardController', ['$scope', '$interval', '$timeout', 'ApiService', 'StorageService', 'SoundService', function($scope, $interval, $timeout, ApiService, StorageService, SoundService) {
  // State variables
  $scope.loading = false;
  $scope.orders = [];
  $scope.activeFilter = 'ALL';
  $scope.searchQuery = '';
  
  // Audio & Live Settings
  $scope.soundEnabled = true;
  $scope.autoRefresh = true;
  $scope.countdown = 10;
  $scope.lastKnownOrderIds = [];
  
  // Modals & Settings
  $scope.showSettingsModal = false;
  $scope.showOrderDetailModal = false;
  $scope.selectedOrder = null;
  $scope.apiUrlInput = StorageService.getApiUrl();
  $scope.isLiveBackend = ApiService.isLiveMode();

  // Metrics
  $scope.metrics = {
    total: 0,
    pending: 0,
    cooking: 0,
    served: 0,
    completed: 0,
    revenue: 0
  };

  /**
   * คำนวณสรุปสถิติ
   */
  $scope.calculateMetrics = function() {
    var m = {
      total: $scope.orders.length,
      pending: 0,
      cooking: 0,
      served: 0,
      completed: 0,
      revenue: 0
    };

    $scope.orders.forEach(function(o) {
      var s = (o.status || '').toUpperCase();
      if (s === 'PENDING') m.pending++;
      else if (s === 'COOKING') m.cooking++;
      else if (s === 'SERVED') m.served++;
      else if (s === 'COMPLETED' || s === 'PAID') {
        m.completed++;
        m.revenue += (Number(o.totalPrice) || 0);
      }
      
      // ยอดขายรวมทุกออเดอร์ที่ไม่ถูกยกเลิก
      if (s !== 'CANCELLED') {
        // สามารถนับยอดขายทั้งหมดได้ตามต้องการ
      }
    });

    $scope.metrics = m;
  };

  /**
   * โหลดรายการออเดอร์
   */
  $scope.loadOrders = function(isAutoPoll) {
    if (!isAutoPoll) $scope.loading = true;

    ApiService.getOrders('ALL').then(function(res) {
      var newOrders = res.data || [];
      
      // ตรวจสอบว่ามีออเดอร์ใหม่สถานะ PENDING เข้ามาหรือไม่เพื่อส่งเสียงเตือน
      if ($scope.lastKnownOrderIds.length > 0 && $scope.soundEnabled) {
        var hasNewPending = newOrders.some(function(o) {
          return o.status === 'PENDING' && $scope.lastKnownOrderIds.indexOf(o.orderId) === -1;
        });

        if (hasNewPending) {
          SoundService.playOrderChime();
          $scope.toast('🔔 มีออเดอร์ใหม่เข้ามา!');
        }
      }

      // บันทึก ID ทั้งหมดไว้เช็คครั้งถัดไป
      $scope.lastKnownOrderIds = newOrders.map(function(o) { return o.orderId; });
      $scope.orders = newOrders;
      $scope.calculateMetrics();
      $scope.isLiveBackend = ApiService.isLiveMode();
      $scope.loading = false;
    }).catch(function(err) {
      console.warn('Load orders error:', err);
      $scope.loading = false;
    });
  };

  /**
   * ปรับสถานะออเดอร์
   */
  $scope.updateOrderStatus = function(order, newStatus) {
    var oldStatus = order.status;
    order.status = newStatus;
    $scope.calculateMetrics();

    ApiService.updateStatus(order.orderId, newStatus).then(function(res) {
      $scope.toast('อัปเดต ' + order.orderId + ' เป็น ' + newStatus + ' แล้ว');
    }).catch(function(err) {
      order.status = oldStatus;
      $scope.calculateMetrics();
      alert('อัปเดตสถานะไม่สำเร็จ: ' + err);
    });
  };

  /**
   * สลับเปิด/ปิดเสียง
   */
  $scope.toggleSound = function() {
    $scope.soundEnabled = !$scope.soundEnabled;
    if ($scope.soundEnabled) {
      SoundService.playOrderChime();
      $scope.toast('เปิดเสียงแจ้งเตือนแล้ว');
    } else {
      $scope.toast('ปิดเสียงแจ้งเตือน');
    }
  };

  /**
   * กรองออเดอร์ตาม Tab และ Search
   */
  $scope.orderFilter = function(order) {
    // Filter status tab
    var matchStatus = ($scope.activeFilter === 'ALL') || (order.status === $scope.activeFilter);
    
    // Filter search box
    var matchSearch = true;
    if ($scope.searchQuery && $scope.searchQuery.trim() !== '') {
      var q = $scope.searchQuery.toLowerCase();
      matchSearch = (order.orderId && order.orderId.toLowerCase().indexOf(q) !== -1) ||
                    (order.tableNo && order.tableNo.toLowerCase().indexOf(q) !== -1) ||
                    (order.customerName && order.customerName.toLowerCase().indexOf(q) !== -1) ||
                    (order.itemsSummary && order.itemsSummary.toLowerCase().indexOf(q) !== -1);
    }

    return matchStatus && matchSearch;
  };

  /**
   * เปิดดูรายละเอียดออเดอร์
   */
  $scope.viewOrderDetail = function(order) {
    $scope.selectedOrder = order;
    $scope.showOrderDetailModal = true;
  };

  /**
   * พิมพ์ใบเสร็จ/ใบสั่งอาหาร
   */
  $scope.printReceipt = function() {
    var elem = document.getElementById('printableReceipt');
    if (!elem) return;
    
    var printWindow = window.open('', '', 'width=450,height=600');
    if (printWindow) {
      printWindow.document.write('<html><head><title>พิมพ์ใบสั่งอาหาร</title>');
      printWindow.document.write('<link href="https://fonts.googleapis.com/css2?family=Prompt:wght@400;600;700&display=swap" rel="stylesheet">');
      printWindow.document.write('<style>body{font-family:"Prompt",sans-serif;padding:20px;color:#1e293b;}</style>');
      printWindow.document.write('</head><body>');
      printWindow.document.write(elem.innerHTML);
      printWindow.document.write('</body></html>');
      printWindow.document.close();
      printWindow.focus();
      setTimeout(function() {
        printWindow.print();
        printWindow.close();
      }, 350);
    }
  };

  /**
   * บันทึกการตั้งค่า Google Apps Script API URL
   */
  $scope.saveApiSettings = function() {
    StorageService.setApiUrl($scope.apiUrlInput);
    $scope.isLiveBackend = ApiService.isLiveMode();
    $scope.showSettingsModal = false;
    $scope.loadOrders(false);
    $scope.toast('บันทึกการเชื่อมต่อเรียบร้อยแล้ว');
  };

  /**
   * Toast แจ้งเตือนสั้นๆ
   */
  $scope.toastMessage = null;
  $scope.toast = function(msg) {
    $scope.toastMessage = msg;
    $timeout(function() {
      $scope.toastMessage = null;
    }, 2500);
  };

  // Timer นับถอยหลังและดึงข้อมูลอัตโนมัติทุก 10 วินาที
  var pollInterval = $interval(function() {
    if (!$scope.autoRefresh) return;
    
    $scope.countdown--;
    if ($scope.countdown <= 0) {
      $scope.countdown = 10;
      $scope.loadOrders(true);
    }
  }, 1000);

  $scope.$on('$destroy', function() {
    if (pollInterval) $interval.cancel(pollInterval);
  });

  // โหลดข้อมูลออเดอร์ทันทีเมื่อเปิดหน้า
  $scope.loadOrders(false);
}]);
