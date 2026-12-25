// =====================================================
//  1. DATA  (everything is saved in localStorage)
// =====================================================
var data = null;            // all saved data lives in this one object
var cart = [];              // items in the current order: { id, qty }
var orderType = 'Dine-in';  // Dine-in, Takeaway or Delivery
var selectedCategory = 'Favorite';
var orderFilter = 'All';
var currentPage = 'pos';
var messageTimer = null;
var yesAction = null;       // what to do when the user presses "Delete"

function makeItem(id, name, price, category, emoji, favorite) {
  return { id: id, name: name, price: price, category: category, emoji: emoji, favorite: favorite };
}

function makeDefaultData() {
  return {
    menu: [
      makeItem(1, 'Chicken Burger', 120, 'Snacks', '🍔', true),
      makeItem(2, 'Cafe Latte', 100, 'Coffee', '☕', true),
      makeItem(3, 'Caesar Salad', 200, 'Main course', '🥗', true),
      makeItem(4, 'Chocolate Donut', 60, 'Desserts', '🍩', true),
      makeItem(5, 'Belgian Choco Shot', 60, 'Coffee', '🥤', true),
      makeItem(6, 'Veg Sandwich', 60, 'Snacks', '🥪', true),
      makeItem(7, 'Chicken Tenders', 200, 'Snacks', '🍗', true),
      makeItem(8, 'Cold Coffee', 80, 'Coffee', '🧋', true),
      makeItem(9, 'Vanilla Latte', 90, 'Coffee', '☕', false),
      makeItem(10, 'Choco Truffle Cake', 80, 'Desserts', '🎂', false),
      makeItem(11, 'Choco Brownie', 60, 'Desserts', '🍫', false),
      makeItem(12, 'Flat White', 120, 'Coffee', '🥛', false),
      makeItem(13, 'Margherita Pizza', 250, 'Pizza', '🍕', false),
      makeItem(14, 'Paneer Tikka Pizza', 300, 'Pizza', '🍕', false),
      makeItem(15, 'Butter Chicken Meal', 280, 'Main course', '🍛', false),
      makeItem(16, 'Extra Cheese', 30, 'Add on', '🧀', false)
    ],
    orders: [],
    nextItemId: 100,
    nextOrderNo: 1001,
    taxPercent: 5,
    servicePercent: 5,
    shopName: 'TableTap Restaurant',
    username: 'admin',
    password: 'admin123'
  };
}

function loadData() {
  try {
    var saved = localStorage.getItem('pos_simple_data');
    if (saved) { data = JSON.parse(saved); }
  } catch (error) { data = null; }
  if (data === null) { data = makeDefaultData(); }
}

function saveData() {
  try { localStorage.setItem('pos_simple_data', JSON.stringify(data)); } catch (error) { }
}

// =====================================================
//  2. SMALL HELPER FUNCTIONS
// =====================================================
function byId(id) { return document.getElementById(id); }

function money(number) { return '₹' + Number(number || 0).toFixed(2); }

// stops user-typed text from breaking the page
function safe(text) {
  text = String(text);
  text = text.split('&').join('&amp;');
  text = text.split('<').join('&lt;');
  text = text.split('>').join('&gt;');
  text = text.split('"').join('&quot;');
  return text;
}

// small message at the bottom of the screen
function showMessage(text) {
  var box = byId('message');
  box.textContent = text;
  box.hidden = false;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(function () { box.hidden = true; }, 2500);
}

function closePopup() { byId('popup').hidden = true; }

// "Are you sure?" box (the normal confirm() does not work inside this page)
function askConfirm(text, action) {
  yesAction = action;
  byId('popupBody').innerHTML = '<p style="color:#111;font-size:16px;margin:10px 0">' + text + '</p>';
  byId('popupButtons').innerHTML =
    '<button class="red" onclick="confirmYes()">Delete</button>' +
    '<button class="closeBtn" onclick="closePopup()">Cancel</button>';
  byId('popup').hidden = false;
}

function confirmYes() {
  closePopup();
  if (yesAction) { yesAction(); }
}

function findMenuItem(id) {
  for (var i = 0; i < data.menu.length; i++) {
    if (data.menu[i].id === id) { return data.menu[i]; }
  }
  return null;
}

function findOrder(orderNo) {
  for (var i = 0; i < data.orders.length; i++) {
    if (data.orders[i].orderNo === orderNo) { return data.orders[i]; }
  }
  return null;
}

// =====================================================
//  3. LOGIN AND LOGOUT
// =====================================================
function login() {
  var user = byId('loginUser').value.trim();
  var pass = byId('loginPass').value;
  if (user === data.username && pass === data.password) {
    try { sessionStorage.setItem('pos_logged_in', 'yes'); } catch (error) { }
    byId('loginError').textContent = '';
    byId('loginPass').value = '';
    openApp();
  } else {
    byId('loginError').textContent = 'Wrong username or password.';
  }
}

function logout() {
  try { sessionStorage.removeItem('pos_logged_in'); } catch (error) { }
  closePopup();
  closeCart();
  document.body.classList.remove('loggedIn');
  byId('loginUser').value = '';
}

function openApp() {
  document.body.classList.add('loggedIn');
  showPage('pos');
}

// =====================================================
//  4. SHOWING PAGES
// =====================================================
function showPage(name) {
  currentPage = name;
  var pages = ['pos', 'orders', 'dashboard', 'menu'];
  for (var i = 0; i < pages.length; i++) {
    byId(pages[i] + 'Page').hidden = (pages[i] !== name);
    byId('nav-' + pages[i]).className = (pages[i] === name) ? 'active' : '';
  }
  closeCart();
  if (name === 'pos') { showPosPage(); }
  if (name === 'orders') { showOrders(); }
  if (name === 'dashboard') { showDashboard(); }
  if (name === 'menu') { showMenuPage(); }
}

// =====================================================
//  5. POS PAGE  (menu + cart)
// =====================================================
function getCategories() {
  var list = ['Favorite', 'All'];
  for (var i = 0; i < data.menu.length; i++) {
    if (list.indexOf(data.menu[i].category) === -1) { list.push(data.menu[i].category); }
  }
  return list;
}

function showPosPage() {
  if (getCategories().indexOf(selectedCategory) === -1) { selectedCategory = 'All'; }

  // category tabs
  var tabs = '';
  var categories = getCategories();
  for (var i = 0; i < categories.length; i++) {
    var cls = (categories[i] === selectedCategory) ? 'active' : '';
    tabs += '<button class="' + cls + '" onclick="chooseCategory(\'' + safe(categories[i]) + '\')">' + safe(categories[i]) + '</button>';
  }
  byId('categoryTabs').innerHTML = tabs;

  // menu items
  var search = byId('searchBox').value.trim().toLowerCase();
  var html = '';
  for (var j = 0; j < data.menu.length; j++) {
    var item = data.menu[j];
    var show = false;
    if (search !== '') {
      show = item.name.toLowerCase().indexOf(search) !== -1;
    } else if (selectedCategory === 'All') {
      show = true;
    } else if (selectedCategory === 'Favorite') {
      show = item.favorite;
    } else {
      show = (item.category === selectedCategory);
    }
    if (show) {
      html += '<button class="item" onclick="addToCart(' + item.id + ')">' +
              '<div class="emoji">' + safe(item.emoji) + '</div>' +
              '<div class="name">' + safe(item.name) + '</div>' +
              '<div class="price">' + money(item.price) + '</div></button>';
    }
  }
  if (html === '') { html = '<div class="empty">No items found.</div>'; }
  byId('itemGrid').innerHTML = html;

  // order type buttons
  var types = ['Dine-in', 'Takeaway', 'Delivery'];
  var typeHtml = '';
  for (var k = 0; k < types.length; k++) {
    var typeClass = (types[k] === orderType) ? 'active' : '';
    typeHtml += '<button class="' + typeClass + '" onclick="chooseType(\'' + types[k] + '\')">' + types[k] + '</button>';
  }
  byId('typeButtons').innerHTML = typeHtml;

  // table list (only fill it once so the choice is kept)
  var select = byId('tableSelect');
  if (select.options.length === 0) {
    for (var t = 1; t <= 12; t++) {
      var option = document.createElement('option');
      option.text = 'T' + t;
      select.add(option);
    }
  }
  select.disabled = (orderType !== 'Dine-in');

  showCart();
}

function chooseCategory(name) {
  selectedCategory = name;
  byId('searchBox').value = '';
  showPosPage();
}

function chooseType(name) {
  orderType = name;
  showPosPage();
}

function searchMenu() {
  if (currentPage !== 'pos') { showPage('pos'); } else { showPosPage(); }
}

function addToCart(id) {
  for (var i = 0; i < cart.length; i++) {
    if (cart[i].id === id) {
      cart[i].qty = cart[i].qty + 1;
      showCart();
      return;
    }
  }
  cart.push({ id: id, qty: 1 });
  showCart();
}

function changeQty(id, change) {
  for (var i = 0; i < cart.length; i++) {
    if (cart[i].id === id) {
      cart[i].qty = cart[i].qty + change;
      if (cart[i].qty < 1) { cart.splice(i, 1); }   // remove the line
      break;
    }
  }
  showCart();
}

function clearCart() {
  cart = [];
  showCart();
}

// turns the cart into a list of { name, price, qty }
function getCartItems() {
  var list = [];
  for (var i = 0; i < cart.length; i++) {
    var menuItem = findMenuItem(cart[i].id);
    if (menuItem) {
      list.push({ id: menuItem.id, name: menuItem.name, price: menuItem.price, qty: cart[i].qty });
    }
  }
  return list;
}

// works out subtotal, tax, service charge, round off and total
function calculateBill(items) {
  var subtotal = 0;
  for (var i = 0; i < items.length; i++) {
    subtotal = subtotal + items[i].price * items[i].qty;
  }
  var tax = subtotal * data.taxPercent / 100;
  var service = subtotal * data.servicePercent / 100;
  var exact = subtotal + tax + service;
  var total = Math.round(exact);
  return { subtotal: subtotal, tax: tax, service: service, roundOff: total - exact, total: total };
}

function showCart() {
  var items = getCartItems();
  var html = '';
  var count = 0;
  for (var i = 0; i < items.length; i++) {
    var line = items[i];
    count = count + line.qty;
    html += '<div class="cartLine"><div>' + safe(line.name) + '<br><small>' + money(line.price) + ' each</small></div>' +
            '<div class="qtyBox"><button onclick="changeQty(' + line.id + ',-1)">−</button><b>' + line.qty + '</b>' +
            '<button onclick="changeQty(' + line.id + ',1)">+</button></div>' +
            '<b>' + money(line.price * line.qty) + '</b></div>';
  }
  if (html === '') { html = '<div class="empty">Tap menu items to start an order.</div>'; }
  byId('cartLines').innerHTML = html;

  var bill = calculateBill(items);
  byId('billBox').innerHTML =
    '<div class="row"><span>Subtotal</span><span>' + money(bill.subtotal) + '</span></div>' +
    '<div class="row"><span>Tax (' + data.taxPercent + '%)</span><span>' + money(bill.tax) + '</span></div>' +
    '<div class="row"><span>Service charge (' + data.servicePercent + '%)</span><span>' + money(bill.service) + '</span></div>' +
    '<div class="row"><span>Round off</span><span>' + money(bill.roundOff) + '</span></div>' +
    '<div class="row total"><span>Total</span><span>' + money(bill.total) + '</span></div>';
  byId('openCartBtn').textContent = 'View order (' + count + ') · ' + money(bill.total);
}

function openCart() { byId('cartPanel').classList.add('open'); }
function closeCart() { byId('cartPanel').classList.remove('open'); }

function sendToKitchen() {
  var items = getCartItems();
  if (items.length === 0) {
    showMessage('Add at least one item.');
    return;
  }
  var bill = calculateBill(items);
  var tableName = '';
  if (orderType === 'Dine-in') { tableName = byId('tableSelect').value; }

  var order = {
    orderNo: data.nextOrderNo,
    type: orderType,
    table: tableName,
    customer: byId('customerName').value.trim(),
    items: items,
    subtotal: bill.subtotal,
    tax: bill.tax,
    service: bill.service,
    roundOff: bill.roundOff,
    total: bill.total,
    status: 'Preparing',
    payment: '',
    time: Date.now()
  };
  data.nextOrderNo = data.nextOrderNo + 1;
  data.orders.push(order);
  saveData();

  cart = [];
  byId('customerName').value = '';
  showCart();
  closeCart();
  showMessage('Order #' + order.orderNo + ' sent to the kitchen.');
}

// =====================================================
//  6. ORDERS PAGE
// =====================================================
function showOrders() {
  var filters = ['All', 'Preparing', 'Ready', 'Paid'];
  var tabs = '';
  for (var i = 0; i < filters.length; i++) {
    var cls = (filters[i] === orderFilter) ? 'active' : '';
    tabs += '<button class="' + cls + '" onclick="chooseOrderFilter(\'' + filters[i] + '\')">' + filters[i] + '</button>';
  }
  byId('orderTabs').innerHTML = tabs;

  var html = '';
  // go from the newest order to the oldest
  for (var j = data.orders.length - 1; j >= 0; j--) {
    var order = data.orders[j];
    if (orderFilter !== 'All' && order.status !== orderFilter) { continue; }

    var itemLines = '';
    for (var k = 0; k < order.items.length; k++) {
      itemLines += order.items[k].qty + ' × ' + safe(order.items[k].name) + '<br>';
    }
    var place = order.type;
    if (order.table !== '') { place = place + ' · ' + order.table; }
    var customer = (order.customer !== '') ? safe(order.customer) : 'Walk-in';
    var time = new Date(order.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    html += '<div class="card">' +
      '<div style="display:flex;justify-content:space-between"><b>#' + order.orderNo + ' · ' + place + '</b>' +
      '<span class="tag ' + order.status + '">' + order.status + '</span></div>' +
      '<div style="color:var(--mut);font-size:13px">' + customer + ' · ' + time + '</div>' +
      '<div style="margin:8px 0">' + itemLines + '</div><b>' + money(order.total) + '</b>' +
      '<div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap">';
    if (order.status === 'Preparing') {
      html += '<button class="grey" onclick="markReady(' + order.orderNo + ')">Mark ready</button>';
    }
    if (order.status === 'Paid') {
      html += '<button onclick="openBill(' + order.orderNo + ')">View bill</button>';
    } else {
      html += '<button onclick="openBill(' + order.orderNo + ')">Bill &amp; pay</button>';
    }
    html += '<button class="red" onclick="deleteOrder(' + order.orderNo + ')">Delete</button></div></div>';
  }
  if (html === '') { html = '<div class="empty">No orders here yet.</div>'; }
  byId('orderList').innerHTML = html;
}

function chooseOrderFilter(name) {
  orderFilter = name;
  showOrders();
}

function markReady(orderNo) {
  findOrder(orderNo).status = 'Ready';
  saveData();
  showOrders();
}

function deleteOrder(orderNo) {
  askConfirm('Delete order #' + orderNo + '?', function () {
    var kept = [];
    for (var i = 0; i < data.orders.length; i++) {
      if (data.orders[i].orderNo !== orderNo) { kept.push(data.orders[i]); }
    }
    data.orders = kept;
    saveData();
    showOrders();
    showMessage('Order deleted.');
  });
}

// the printed bill pop-up
function openBill(orderNo) {
  var order = findOrder(orderNo);
  var html = '<h2>' + safe(data.shopName) + '</h2>';
  var info = 'Bill #' + order.orderNo + ' · ' + new Date(order.time).toLocaleString() + '<br>' + order.type;
  if (order.table !== '') { info += ' · Table ' + order.table; }
  if (order.customer !== '') { info += ' · ' + safe(order.customer); }
  html += '<p>' + info + '</p><hr>';

  for (var i = 0; i < order.items.length; i++) {
    var line = order.items[i];
    html += '<div class="row"><span>' + line.qty + ' × ' + safe(line.name) + '</span><span>' + money(line.price * line.qty) + '</span></div>';
  }
  html += '<hr>' +
    '<div class="row"><span>Subtotal</span><span>' + money(order.subtotal) + '</span></div>' +
    '<div class="row"><span>Tax</span><span>' + money(order.tax) + '</span></div>' +
    '<div class="row"><span>Service charge</span><span>' + money(order.service) + '</span></div>' +
    '<div class="row"><span>Round off</span><span>' + money(order.roundOff) + '</span></div>' +
    '<div class="row total"><span>Total</span><span>' + money(order.total) + '</span></div>';

  var buttons = '';
  if (order.status === 'Paid') {
    html += '<p><b>Paid by ' + order.payment + '</b></p>';
  } else {
    html += '<div style="margin-top:10px"><label>Payment method</label>' +
            '<select id="payMethod"><option>Cash</option><option>Card</option><option>UPI</option></select></div>';
    buttons += '<button onclick="payBill(' + order.orderNo + ')">Confirm payment</button>';
  }
  html += '<p>Thank you, visit again!</p>';
  buttons += '<button class="grey" onclick="window.print()">Print</button>' +
             '<button class="closeBtn" onclick="closePopup()">Close</button>';

  byId('popupBody').innerHTML = html;
  byId('popupButtons').innerHTML = buttons;
  byId('popup').hidden = false;
}

function payBill(orderNo) {
  var order = findOrder(orderNo);
  order.status = 'Paid';
  order.payment = byId('payMethod').value;
  saveData();
  closePopup();
  showPage(currentPage);
  showMessage('Payment received.');
}

// =====================================================
//  7. DASHBOARD PAGE
// =====================================================
function showDashboard() {
  var today = new Date().toDateString();
  var ordersToday = 0;
  var paidToday = 0;
  var salesToday = 0;
  var openOrders = 0;
  var openAmount = 0;

  for (var i = 0; i < data.orders.length; i++) {
    var order = data.orders[i];
    if (new Date(order.time).toDateString() === today) {
      ordersToday++;
      if (order.status === 'Paid') {
        paidToday++;
        salesToday += order.total;
      }
    }
    if (order.status !== 'Paid') {
      openOrders++;
      openAmount += order.total;
    }
  }
  var average = (paidToday > 0) ? salesToday / paidToday : 0;

  var stats = [
    ['Today\'s sales', money(salesToday)],
    ['Orders today', ordersToday],
    ['Average bill', money(average)],
    ['Open orders', openOrders + ' · ' + money(openAmount)]
  ];
  var statHtml = '';
  for (var s = 0; s < stats.length; s++) {
    statHtml += '<div class="card"><span>' + stats[s][0] + '</span><b>' + stats[s][1] + '</b></div>';
  }
  byId('statBoxes').innerHTML = statHtml;

  // count how many of each item were sold
  var sold = {};
  for (var a = 0; a < data.orders.length; a++) {
    for (var b = 0; b < data.orders[a].items.length; b++) {
      var line = data.orders[a].items[b];
      if (sold[line.name] === undefined) { sold[line.name] = 0; }
      sold[line.name] += line.qty;
    }
  }
  var soldList = [];
  for (var name in sold) { soldList.push({ name: name, qty: sold[name] }); }
  soldList.sort(function (x, y) { return y.qty - x.qty; });   // biggest first
  soldList = soldList.slice(0, 5);

  var topHtml = '';
  for (var t = 0; t < soldList.length; t++) {
    var width = soldList[t].qty / soldList[0].qty * 100;
    topHtml += '<div class="barRow"><span>' + safe(soldList[t].name) + '</span><div style="width:' + width + '%"></div><b>' + soldList[t].qty + '</b></div>';
  }
  if (topHtml === '') { topHtml = '<div class="empty">No orders yet.</div>'; }
  byId('topItems').innerHTML = topHtml;

  // money received by Cash / Card / UPI
  var payments = { Cash: 0, Card: 0, UPI: 0 };
  var paidOrders = [];
  for (var p = 0; p < data.orders.length; p++) {
    if (data.orders[p].status === 'Paid') {
      payments[data.orders[p].payment] += data.orders[p].total;
      paidOrders.push(data.orders[p]);
    }
  }
  var biggest = Math.max(payments.Cash, payments.Card, payments.UPI, 1);
  var payHtml = '';
  for (var method in payments) {
    payHtml += '<div class="barRow"><span>' + method + '</span><div style="width:' + payments[method] / biggest * 100 + '%"></div><b>' + money(payments[method]) + '</b></div>';
  }
  byId('paymentList').innerHTML = payHtml;

  // last 6 paid orders
  var recentHtml = '';
  for (var r = paidOrders.length - 1; r >= 0 && r >= paidOrders.length - 6; r--) {
    var o = paidOrders[r];
    recentHtml += '<tr><td>#' + o.orderNo + '</td><td>' + o.type + ' ' + o.table + '</td><td>' + o.payment + '</td><td class="right">' + money(o.total) + '</td></tr>';
  }
  if (recentHtml === '') {
    byId('recentOrders').innerHTML = '<div class="empty">No paid orders yet.</div>';
  } else {
    byId('recentOrders').innerHTML = '<table><tr><th>Order</th><th>Type</th><th>Paid by</th><th class="right">Total</th></tr>' + recentHtml + '</table>';
  }
}

// =====================================================
//  8. MENU PAGE  (add / delete items, settings)
// =====================================================
function showMenuPage() {
  byId('taxInput').value = data.taxPercent;
  byId('serviceInput').value = data.servicePercent;
  byId('shopNameInput').value = data.shopName;
  byId('userInput').value = data.username;
  byId('passInput').value = data.password;

  var rows = '';
  for (var i = 0; i < data.menu.length; i++) {
    var item = data.menu[i];
    var starText = item.favorite ? '★ Favorite' : '☆ Favorite';
    rows += '<tr><td>' + safe(item.emoji) + '</td><td>' + safe(item.name) + '</td><td>' + safe(item.category) + '</td>' +
            '<td class="right">' + money(item.price) + '</td><td>' +
            '<button class="grey" onclick="toggleFavorite(' + item.id + ')">' + starText + '</button> ' +
            '<button class="red" onclick="deleteMenuItem(' + item.id + ')">Delete</button></td></tr>';
  }
  byId('menuTable').innerHTML = '<table><tr><th></th><th>Item</th><th>Category</th><th class="right">Price</th><th>Actions</th></tr>' + rows + '</table>';
}

function addMenuItem() {
  var name = byId('newName').value.trim();
  var price = parseFloat(byId('newPrice').value);
  var category = byId('newCategory').value.trim();
  var emoji = byId('newEmoji').value.trim();

  if (name === '' || isNaN(price) || price <= 0) {
    showMessage('Enter a name and a price above 0.');
    return;
  }
  if (category === '') { category = 'Other'; }
  if (emoji === '') { emoji = '🍽️'; }

  data.menu.push(makeItem(data.nextItemId, name, price, category, emoji, false));
  data.nextItemId = data.nextItemId + 1;
  saveData();

  byId('newName').value = '';
  byId('newPrice').value = '';
  byId('newCategory').value = '';
  byId('newEmoji').value = '';
  showMenuPage();
  showMessage('Item added.');
}

function toggleFavorite(id) {
  var item = findMenuItem(id);
  item.favorite = !item.favorite;
  saveData();
  showMenuPage();
}

function deleteMenuItem(id) {
  askConfirm('Delete this menu item?', function () {
    var kept = [];
    for (var i = 0; i < data.menu.length; i++) {
      if (data.menu[i].id !== id) { kept.push(data.menu[i]); }
    }
    data.menu = kept;
    // also remove it from the cart if it was there
    var keptCart = [];
    for (var j = 0; j < cart.length; j++) {
      if (cart[j].id !== id) { keptCart.push(cart[j]); }
    }
    cart = keptCart;
    saveData();
    showMenuPage();
    showMessage('Item deleted.');
  });
}

function saveSettings() {
  var user = byId('userInput').value.trim();
  var pass = byId('passInput').value;
  if (user === '' || pass === '') {
    showMessage('Username and password cannot be empty.');
    return;
  }
  data.taxPercent = parseFloat(byId('taxInput').value) || 0;
  data.servicePercent = parseFloat(byId('serviceInput').value) || 0;
  data.shopName = byId('shopNameInput').value.trim() || 'TableTap Restaurant';
  data.username = user;
  data.password = pass;
  saveData();
  showMessage('Settings saved.');
}

function resetAll() {
  askConfirm('Erase all orders and reset the menu? This cannot be undone.', function () {
    var oldUser = data.username;
    var oldPass = data.password;
    data = makeDefaultData();
    data.username = oldUser;      // keep the login the same
    data.password = oldPass;
    saveData();
    cart = [];
    showPage('pos');
    showMessage('All data erased.');
  });
}

// =====================================================
//  9. START THE APP
// =====================================================
loadData();
byId('loginPass').onkeydown = function (event) {
  if (event.key === 'Enter') { login(); }
};
try {
  if (sessionStorage.getItem('pos_logged_in') === 'yes') { openApp(); }
} catch (error) { }
