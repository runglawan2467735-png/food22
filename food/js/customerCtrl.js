/**
 * Customer Ordering Controller
 */

app.controller('CustomerController', ['$scope', '$interval', '$timeout', 'ApiService', 'StorageService', function($scope, $interval, $timeout, ApiService, StorageService) {
  // State variables
  $scope.loading = false;
  $scope.submitting = false;
  $scope.menuList = [];
  $scope.categories = ['ทั้งหมด', 'ส้มตำ', 'ย่าง/ทอด', 'ลาบ/น้ำตก', 'ข้าว/เครื่องดื่ม'];
  $scope.activeCategory = 'ทั้งหมด';
  $scope.searchQuery = '';
  
  // Table Detection from URL (e.g. index.html?table=3 or ?t=5)
  function initTableFromUrl() {
    try {
      var params = new URLSearchParams(window.location.search);
      var t = params.get('table') || params.get('t') || params.get('tableno');
      if (t) {
        t = decodeURIComponent(t).trim();
        if (/^\d+$/.test(t)) {
          return 'โต๊ะ ' + t;
        }
        return t;
      }
    } catch(e) {}
    return 'โต๊ะ 1';
  }

  // Cart & Order Form
  $scope.cart = StorageService.getCart();
  $scope.tableNo = initTableFromUrl();
  $scope.customerName = '';
  $scope.orderNotes = '';
  $scope.tableOptions = [
    'โต๊ะ 1', 'โต๊ะ 2', 'โต๊ะ 3', 'โต๊ะ 4', 'โต๊ะ 5',
    'โต๊ะ 6', 'โต๊ะ 7', 'โต๊ะ 8', 'โต๊ะ 9', 'โต๊ะ 10',
    'กลับบ้าน (Takeaway)'
  ];

  // Modals state
  $scope.showCartModal = false;
  $scope.showSuccessModal = false;
  $scope.showSettingsModal = false;
  $scope.showTableSelectModal = false;
  
  // Active Order Tracking
  $scope.activeOrder = StorageService.getActiveOrder();
  $scope.apiUrlInput = StorageService.getApiUrl();
  $scope.isLiveBackend = ApiService.isLiveMode();

  /**
   * โหลดเมนูอาหาร
   */
  $scope.loadMenu = function() {
    $scope.loading = true;
    ApiService.getMenu().then(function(res) {
      $scope.menuList = res.data;
      $scope.isLiveBackend = ApiService.isLiveMode();
      $scope.loading = false;
    }).catch(function(err) {
      $scope.loading = false;
    });
  };

  /**
   * กรองตามหมวดหมู่
   */
  $scope.setCategory = function(cat) {
    $scope.activeCategory = cat;
  };

  /**
   * ตัวกรองเมนู
   */
  $scope.menuFilter = function(item) {
    var matchCategory = ($scope.activeCategory === 'ทั้งหมด') || (item.category === $scope.activeCategory);
    var matchSearch = true;
    if ($scope.searchQuery && $scope.searchQuery.trim() !== '') {
      var q = $scope.searchQuery.toLowerCase();
      matchSearch = (item.name && item.name.toLowerCase().indexOf(q) !== -1) ||
                    (item.description && item.description.toLowerCase().indexOf(q) !== -1);
    }
    return matchCategory && matchSearch;
  };

  /**
   * เพิ่มสินค้าลงตะกร้า
   */
  $scope.addToCart = function(item) {
    var found = $scope.cart.find(function(c) { return c.id === item.id; });
    if (found) {
      found.qty += 1;
    } else {
      $scope.cart.push({
        id: item.id,
        name: item.name,
        category: item.category,
        price: item.price,
        image: item.image,
        qty: 1,
        notes: ''
      });
    }
    StorageService.saveCart($scope.cart);
    $scope.toast('เพิ่ม ' + item.name + ' ลงตะกร้าแล้ว');
  };

  /**
   * ปรับจำนวนในตะกร้า
   */
  $scope.increaseQty = function(item) {
    item.qty += 1;
    StorageService.saveCart($scope.cart);
  };

  $scope.decreaseQty = function(item) {
    if (item.qty > 1) {
      item.qty -= 1;
    } else {
      $scope.removeFromCart(item);
      return;
    }
    StorageService.saveCart($scope.cart);
  };

  $scope.removeFromCart = function(item) {
    $scope.cart = $scope.cart.filter(function(c) { return c.id !== item.id; });
    StorageService.saveCart($scope.cart);
  };

  $scope.clearCart = function() {
    $scope.cart = [];
    StorageService.saveCart($scope.cart);
  };

  /**
   * คำนวณจำนวนรวมและยอดเงินรวม
   */
  $scope.getCartCount = function() {
    return $scope.cart.reduce(function(sum, item) { return sum + item.qty; }, 0);
  };

  $scope.getCartTotal = function() {
    return $scope.cart.reduce(function(sum, item) { return sum + (item.qty * item.price); }, 0);
  };

  /**
   * ส่งคำสั่งซื้อ
   */
  $scope.submitOrder = function() {
    if ($scope.cart.length === 0) {
      alert('กรุณาเลือกรายการอาหารก่อนสั่งซื้อ');
      return;
    }
    if (!$scope.tableNo) {
      alert('กรุณาเลือกหมายเลขโต๊ะ');
      return;
    }

    $scope.submitting = true;
    var orderData = {
      tableNo: $scope.tableNo,
      customerName: $scope.customerName || 'ลูกค้าทั่วไป',
      notes: $scope.orderNotes,
      totalPrice: $scope.getCartTotal(),
      items: $scope.cart
    };

    ApiService.createOrder(orderData).then(function(res) {
      $scope.submitting = false;
      $scope.showCartModal = false;
      
      // บันทึกคำสั่งซื้อล่าสุดไว้สำหรับติดตาม
      $scope.activeOrder = {
        orderId: res.orderId,
        timestamp: res.timestamp || new Date().toLocaleTimeString('th-TH'),
        tableNo: $scope.tableNo,
        totalPrice: $scope.getCartTotal(),
        status: 'PENDING',
        items: angular.copy($scope.cart)
      };
      StorageService.saveActiveOrder($scope.activeOrder);

      // เคลียร์ตะกร้า
      $scope.clearCart();
      $scope.orderNotes = '';

      // เปิดหน้าจอสำเร็จ
      $scope.showSuccessModal = true;
    }).catch(function(err) {
      $scope.submitting = false;
      alert('เกิดข้อผิดพลาดในการส่งคำสั่งซื้อ: ' + err);
    });
  };

  /**
   * ตรวจสอบสถานะคำสั่งซื้อล่าสุด
   */
  $scope.checkActiveOrderStatus = function() {
    if (!$scope.activeOrder || !$scope.activeOrder.orderId) return;
    
    // ดึงสถานะออเดอร์
    ApiService.getOrders('ALL').then(function(res) {
      var match = (res.data || []).find(function(o) { return o.orderId === $scope.activeOrder.orderId; });
      if (match) {
        $scope.activeOrder.status = match.status;
        StorageService.saveActiveOrder($scope.activeOrder);
      }
    });
  };

  /**
   * Toast แจ้งเตือนสั้นๆ
   */
  $scope.toastMessage = null;
  $scope.toast = function(msg) {
    $scope.toastMessage = msg;
    $timeout(function() {
      $scope.toastMessage = null;
    }, 2000);
  };

  /**
   * บันทึกการตั้งค่า Google Apps Script API URL
   */
  $scope.saveApiSettings = function() {
    StorageService.setApiUrl($scope.apiUrlInput);
    $scope.isLiveBackend = ApiService.isLiveMode();
    $scope.showSettingsModal = false;
    $scope.loadMenu();
    $scope.toast('บันทึกการเชื่อมต่อเรียบร้อยแล้ว');
  };

  // ตรวจสอบสถานะออเดอร์อัตโนมัติทุก 15 วินาที
  var statusTimer = $interval(function() {
    if ($scope.activeOrder && $scope.activeOrder.status !== 'COMPLETED' && $scope.activeOrder.status !== 'CANCELLED') {
      $scope.checkActiveOrderStatus();
    }
  }, 15000);

  $scope.$on('$destroy', function() {
    if (statusTimer) $interval.cancel(statusTimer);
  });

  // โหลดเมนูครั้งแรก
  $scope.loadMenu();
}]);
