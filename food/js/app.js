/**
 * AngularJS Food App Module & Shared Services
 */

var app = angular.module('foodApp', []);

// Configuration Constant
app.constant('CONFIG', {
  DEFAULT_STORAGE_KEY_API: 'FOOD_APP_GAS_API_URL',
  DEFAULT_STORAGE_KEY_CART: 'FOOD_APP_CART',
  DEFAULT_STORAGE_KEY_ACTIVE_ORDER: 'FOOD_APP_ACTIVE_ORDER',
  DEFAULT_STORAGE_KEY_MOCK_ORDERS: 'FOOD_APP_MOCK_ORDERS',
  POLLING_INTERVAL_MS: 10000,
  
  // เมนูเริ่มต้น (ตรงกับรูปภาพในโฟลเดอร์ image)
  DEFAULT_MENU: [
    {
      id: 'M001',
      name: 'ส้มตำไทยไข่เค็ม',
      category: 'ส้มตำ',
      price: 65,
      image: 'image/somtum.jpg',
      description: 'ส้มตำไทยรสเด็ด ครบรส เปรี้ยว หวาน เค็ม เผ็ดกำลังดี เสิร์ฟพร้อมไข่เค็มมันๆ',
      isAvailable: true
    },
    {
      id: 'M002',
      name: 'ไก่ย่างสมุนไพรสูตรเด็ด',
      category: 'ย่าง/ทอด',
      price: 95,
      image: 'image/kai.jpg',
      description: 'ไก่ย่างหมักสมุนไพร หนังกรอบเนื้อนุ่ม เสิร์ฟพร้อมน้ำจิ้มแจ่วรสแซ่บ',
      isAvailable: true
    },
    {
      id: 'M003',
      name: 'ลาบหมูแซ่บ',
      category: 'ลาบ/น้ำตก',
      price: 75,
      image: 'image/lab.jpg',
      description: 'ลาบหมูสับ ปรุงรสด้วยข้าวคั่วและพริกป่นหอมๆ แซ่บถึงใจแบบอีสานแท้',
      isAvailable: true
    },
    {
      id: 'M004',
      name: 'คอหมูย่างฉ่ำๆ',
      category: 'ย่าง/ทอด',
      price: 90,
      image: 'image/pig.jpg',
      description: 'คอหมูย่างนุ่มฉ่ำ ย่างเตาถ่านหอมละมุน เสิร์ฟคู่แจ่วมะขามเปียก',
      isAvailable: true
    },
    {
      id: 'M005',
      name: 'ข้าวเหนียวนุ่มร้อนๆ',
      category: 'ข้าว/เครื่องดื่ม',
      price: 15,
      image: 'image/kaow.jpg',
      description: 'ข้าวเหนียวเขี้ยวงู นึ่งร้อนๆ นุ่มอร่อยตลอดวัน',
      isAvailable: true
    }
  ]
});

/**
 * Storage Service - จัดการ LocalStorage
 */
app.service('StorageService', ['CONFIG', function(CONFIG) {
  this.getApiUrl = function() {
    return localStorage.getItem(CONFIG.DEFAULT_STORAGE_KEY_API) || '';
  };

  this.setApiUrl = function(url) {
    localStorage.setItem(CONFIG.DEFAULT_STORAGE_KEY_API, (url || '').trim());
  };

  this.getCart = function() {
    var raw = localStorage.getItem(CONFIG.DEFAULT_STORAGE_KEY_CART);
    return raw ? JSON.parse(raw) : [];
  };

  this.saveCart = function(cart) {
    localStorage.setItem(CONFIG.DEFAULT_STORAGE_KEY_CART, JSON.stringify(cart || []));
  };

  this.getActiveOrder = function() {
    var raw = localStorage.getItem(CONFIG.DEFAULT_STORAGE_KEY_ACTIVE_ORDER);
    return raw ? JSON.parse(raw) : null;
  };

  this.saveActiveOrder = function(order) {
    if (!order) {
      localStorage.removeItem(CONFIG.DEFAULT_STORAGE_KEY_ACTIVE_ORDER);
    } else {
      localStorage.setItem(CONFIG.DEFAULT_STORAGE_KEY_ACTIVE_ORDER, JSON.stringify(order));
    }
  };

  this.getMockOrders = function() {
    var raw = localStorage.getItem(CONFIG.DEFAULT_STORAGE_KEY_MOCK_ORDERS);
    if (raw) return JSON.parse(raw);
    
    // Initial mock sample orders
    var initial = [
      {
        orderId: 'ORD-' + (new Date().toISOString().slice(0,10).replace(/-/g,'')) + '-1001',
        timestamp: new Date().toLocaleTimeString('th-TH'),
        tableNo: 'โต๊ะ 3',
        customerName: 'คุณสมศักดิ์',
        itemsSummary: 'ส้มตำไทยไข่เค็ม (2), ไก่ย่างสมุนไพรสูตรเด็ด (1)',
        totalPrice: 225,
        status: 'PENDING',
        notes: 'เผ็ดน้อย ไม่ใส่ถั่ว',
        items: [
          { menuId: 'M001', menuName: 'ส้มตำไทยไข่เค็ม', qty: 2, pricePerUnit: 65, subtotal: 130, notes: 'เผ็ดน้อย' },
          { menuId: 'M002', menuName: 'ไก่ย่างสมุนไพรสูตรเด็ด', qty: 1, pricePerUnit: 95, subtotal: 95, notes: '' }
        ]
      }
    ];
    localStorage.setItem(CONFIG.DEFAULT_STORAGE_KEY_MOCK_ORDERS, JSON.stringify(initial));
    return initial;
  };

  this.saveMockOrders = function(orders) {
    localStorage.setItem(CONFIG.DEFAULT_STORAGE_KEY_MOCK_ORDERS, JSON.stringify(orders || []));
  };
}]);

/**
 * Sound Service - เล่นเสียงแจ้งเตือนออเดอร์ใหม่ด้วย Web Audio API (ไม่ต้องโหลดไฟล์ MP3)
 */
app.service('SoundService', function() {
  var audioCtx = null;

  function initAudio() {
    if (!audioCtx) {
      var AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  this.playOrderChime = function() {
    try {
      initAudio();
      if (!audioCtx) return;

      var now = audioCtx.currentTime;

      // Note 1: E5 (659.25 Hz)
      var osc1 = audioCtx.createOscillator();
      var gain1 = audioCtx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(659.25, now);
      gain1.gain.setValueAtTime(0.3, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc1.connect(gain1);
      gain1.connect(audioCtx.destination);
      osc1.start(now);
      osc1.stop(now + 0.35);

      // Note 2: G#5 (830.61 Hz)
      var osc2 = audioCtx.createOscillator();
      var gain2 = audioCtx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(830.61, now + 0.15);
      gain2.gain.setValueAtTime(0.35, now + 0.15);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc2.connect(gain2);
      gain2.connect(audioCtx.destination);
      osc2.start(now + 0.15);
      osc2.stop(now + 0.6);

      // Note 3: B5 (987.77 Hz)
      var osc3 = audioCtx.createOscillator();
      var gain3 = audioCtx.createGain();
      osc3.type = 'triangle';
      osc3.frequency.setValueAtTime(987.77, now + 0.3);
      gain3.gain.setValueAtTime(0.4, now + 0.3);
      gain3.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
      osc3.connect(gain3);
      gain3.connect(audioCtx.destination);
      osc3.start(now + 0.3);
      osc3.stop(now + 1.1);
    } catch (e) {
      console.warn('Audio play error:', e);
    }
  };
});

/**
 * ApiService - จัดการติดต่อ Google Apps Script API หรือ Mock Mode
 */
app.service('ApiService', ['$http', '$q', 'CONFIG', 'StorageService', function($http, $q, CONFIG, StorageService) {
  var self = this;

  // ตรวจสอบว่าเปิดโหมดต่อ Live Google Apps Script หรือไม่
  this.isLiveMode = function() {
    var url = StorageService.getApiUrl();
    return url && url.startsWith('http');
  };

  /**
   * ดึงรายการเมนู
   */
  this.getMenu = function() {
    var deferred = $q.defer();
    var apiUrl = StorageService.getApiUrl();

    if (self.isLiveMode()) {
      $http({
        method: 'GET',
        url: apiUrl,
        params: { action: 'getMenu', _t: new Date().getTime() }
      }).then(function(res) {
        if (res.data && res.data.success && res.data.data && res.data.data.length > 0) {
          // จัด path รูปภาพถ้าเป็นชื่อไฟล์เดี่ยวๆ ให้ชี้ไปที่ image/
          var list = res.data.data.map(function(item) {
            if (item.image && !item.image.startsWith('http') && !item.image.startsWith('image/')) {
              item.image = 'image/' + item.image;
            }
            return item;
          });
          deferred.resolve({ isLive: true, data: list });
        } else {
          // กรณีชีตว่าง ให้ใช้ default menu
          deferred.resolve({ isLive: true, data: CONFIG.DEFAULT_MENU });
        }
      }).catch(function(err) {
        console.warn('GAS fetch failed, falling back to local menu:', err);
        deferred.resolve({ isLive: false, data: CONFIG.DEFAULT_MENU, fallback: true });
      });
    } else {
      // Local Mock Mode
      deferred.resolve({ isLive: false, data: CONFIG.DEFAULT_MENU });
    }

    return deferred.promise;
  };

  /**
   * บันทึกคำสั่งซื้อใหม่
   */
  this.createOrder = function(orderData) {
    var deferred = $q.defer();
    var apiUrl = StorageService.getApiUrl();

    if (self.isLiveMode()) {
      // Google Apps Script ต้องการ POST แบบ text/plain หรือ form เพื่อหลีกเลี่ยง CORS preflight options
      $http({
        method: 'POST',
        url: apiUrl,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        data: JSON.stringify(angular.extend({ action: 'createOrder' }, orderData))
      }).then(function(res) {
        if (res.data && res.data.success) {
          deferred.resolve(res.data);
        } else {
          deferred.reject(res.data ? res.data.error : 'สั่งอาหารไม่สำเร็จ');
        }
      }).catch(function(err) {
        console.warn('GAS POST failed, saving to local mock fallback:', err);
        var mockResult = self._createMockOrder(orderData);
        deferred.resolve(mockResult);
      });
    } else {
      // Local Mock Mode
      var mockResult = self._createMockOrder(orderData);
      deferred.resolve(mockResult);
    }

    return deferred.promise;
  };

  /**
   * ดึงรายการออเดอร์สำหรับ Dashboard
   */
  this.getOrders = function(statusFilter) {
    var deferred = $q.defer();
    var apiUrl = StorageService.getApiUrl();

    if (self.isLiveMode()) {
      $http({
        method: 'GET',
        url: apiUrl,
        params: { action: 'getOrders', status: statusFilter || 'ALL', _t: new Date().getTime() }
      }).then(function(res) {
        if (res.data && res.data.success) {
          deferred.resolve({ isLive: true, data: res.data.data || [] });
        } else {
          deferred.resolve({ isLive: true, data: StorageService.getMockOrders() });
        }
      }).catch(function(err) {
        console.warn('GAS getOrders failed:', err);
        deferred.resolve({ isLive: false, data: StorageService.getMockOrders(), fallback: true });
      });
    } else {
      // Local Mock Mode
      var orders = StorageService.getMockOrders();
      if (statusFilter && statusFilter !== 'ALL') {
        orders = orders.filter(function(o) { return o.status === statusFilter.toUpperCase(); });
      }
      deferred.resolve({ isLive: false, data: orders });
    }

    return deferred.promise;
  };

  /**
   * อัปเดตสถานะออเดอร์
   */
  this.updateStatus = function(orderId, newStatus) {
    var deferred = $q.defer();
    var apiUrl = StorageService.getApiUrl();

    if (self.isLiveMode()) {
      $http({
        method: 'POST',
        url: apiUrl,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        data: JSON.stringify({ action: 'updateStatus', orderId: orderId, status: newStatus })
      }).then(function(res) {
        deferred.resolve(res.data);
      }).catch(function(err) {
        self._updateMockStatus(orderId, newStatus);
        deferred.resolve({ success: true, orderId: orderId, newStatus: newStatus });
      });
    } else {
      self._updateMockStatus(orderId, newStatus);
      deferred.resolve({ success: true, orderId: orderId, newStatus: newStatus });
    }

    return deferred.promise;
  };

  // Mock Helper Functions
  this._createMockOrder = function(orderData) {
    var now = new Date();
    var dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    var rand = Math.floor(1000 + Math.random() * 9000);
    var orderId = 'ORD-' + dateStr + '-' + rand;

    var itemsSummary = (orderData.items || []).map(function(i) {
      return i.name + ' (' + i.qty + ')';
    }).join(', ');

    var newOrder = {
      orderId: orderId,
      timestamp: now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
      tableNo: orderData.tableNo || 'โต๊ะ 1',
      customerName: orderData.customerName || 'ลูกค้าทั่วไป',
      itemsSummary: itemsSummary,
      totalPrice: orderData.totalPrice || 0,
      status: 'PENDING',
      notes: orderData.notes || '',
      items: orderData.items || []
    };

    var currentOrders = StorageService.getMockOrders();
    currentOrders.unshift(newOrder);
    StorageService.saveMockOrders(currentOrders);

    return {
      success: true,
      orderId: orderId,
      timestamp: newOrder.timestamp,
      totalPrice: newOrder.totalPrice,
      status: 'PENDING',
      message: 'สั่งอาหารสำเร็จ (บันทึกในระบบ)'
    };
  };

  this._updateMockStatus = function(orderId, newStatus) {
    var orders = StorageService.getMockOrders();
    for (var i = 0; i < orders.length; i++) {
      if (orders[i].orderId === orderId) {
        orders[i].status = newStatus.toUpperCase();
        break;
      }
    }
    StorageService.saveMockOrders(orders);
  };
}]);
