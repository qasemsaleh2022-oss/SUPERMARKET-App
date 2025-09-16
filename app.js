// ===== البيانات الافتراضية =====
    const DEFAULT_ITEMS = [
      {id: 1, name: "دقيق السنابل 50 كيلو", unit: "كيس", purchasePrice: 2500, price: 2700, profit: 200, stock: 30},
      {id: 2, name: "دقيق السنابل 25 كيلو", unit: "قطمه", purchasePrice: 1300, price: 1400, profit: 100, stock: 50},
      {id: 3, name: "بر السعيد مطحون 50 كيلو", unit: "كيس", purchasePrice: 2200, price: 2450, profit: 250, stock: 20},
      {id: 4, name: "بر السعيد 25 كيلو", unit: "قطمه", purchasePrice: 1150, price: 1250, profit: 100, stock: 40},
      {id: 5, name: "زيت", unit: "لتر", purchasePrice: 600, price: 800, profit: 200, stock: 20},
      {id: 6, name: "سكر", unit: "كيس", purchasePrice: 300, price: 400, profit: 100, stock: 40},
      {id: 7, name: "تونه", unit: "علبة", purchasePrice: 120, price: 180, profit: 60, stock: 50},
      {id: 8, name: "صاردين", unit: "علبة", purchasePrice: 80, price: 120, profit: 40, stock: 60},
      {id: 9, name: "شوكولاته بريك", unit: "حبة", purchasePrice: 25, price: 40, profit: 15, stock: 100},
      {id: 10, name: "ملح", unit: "كيس", purchasePrice: 50, price: 80, profit: 30, stock: 80},
      {id: 11, name: "أرز", unit: "كغم", purchasePrice: 400, price: 500, profit: 100, stock: 50},
      {id: 12, name: "معكرونة", unit: "علبة", purchasePrice: 150, price: 250, profit: 100, stock: 60},
    ];
// ===== متغيرات التطبيق =====
    let items = [];
    let customers = [];
    let invoices = [];
    let plan = {type: 'free', price: 0};
    let store = {name: 'QASEM FOR SUPERMARKET SYSTEMS', phone: '733239920'};
    let users = {admin: {password: 'admin123', name: 'مدير النظام'}};
    let nextInvoiceNumber = 1;
    let nextItemId = DEFAULT_ITEMS.length + 1;
    
    // ===== نظام التخزين =====
    const DB = {
      set: (key, value) => localStorage.setItem(key, JSON.stringify(value)),
      get: (key, defaultValue) => {
        const value = localStorage.getItem(key);
        return value ? JSON.parse(value) : defaultValue;
      }
    };
    
    // ===== متغيرات الفاتورة الحالية =====
    let editingIndex = null;
    let currentCustomerLedger = null;
    let currentInvoiceItems = [];
    let currentPaymentMethod = 'نقدي';
    let currentInvoiceStatus = 'suspended';
    let editingInvoiceId = null;
    let currentLedgerCurrency = 'ALL';
    let editingTransactionId = null;

    const CURRENCY = {
      YER: {symbol:'﷼', code:'YER'},
      SAR: {symbol:'﷼', code:'SAR'},
      USD: {symbol:'$', code:'USD'}
    };

    // ===== Helpers =====
    const $ = sel => document.querySelector(sel);
    const $$ = sel => Array.from(document.querySelectorAll(sel));
    document.getElementById('year').textContent = new Date().getFullYear();

    function formatMoney(v, cur='YER'){
      const symbol = CURRENCY[cur]?.symbol || '';
      return `${symbol} <span class="ltr-number">${Number(v||0).toLocaleString('en-US')}</span>`;
    }
    
    function parseNumber(value) {
      return parseFloat(value || 0);
    }
    
    function formatPhoneNumber(countryCode, phone) {
      const cleanedPhone = phone.replace(/\D/g, '');
      if (countryCode === '+967') {
        if (cleanedPhone.length === 9) {
          return cleanedPhone.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3');
        } else if (cleanedPhone.length === 7) {
          return cleanedPhone.replace(/(\d{3})(\d{2})(\d{2})/, '$1 $2 $3');
        }
      }
      return countryCode + ' ' + cleanedPhone;
    }

    function escapeHtml(text) {
      const div = document.createElement('div');
      div.textContent = text;
      return div.innerHTML;
    }

    function showAlert(message, type = 'info') {
      alert(message);
    }

    // ===== Navigation =====
    $$('.tab').forEach(btn => {
      btn.addEventListener('click', ()=>{
        $$('.tab').forEach(b=>b.classList.remove('active'));
        btn.classList.add('active');
        $$('.view').forEach(v=>v.classList.remove('active'));
        document.querySelector(btn.dataset.target).classList.add('active');
        
        if (btn.dataset.target === '#unpostInvoices') {
          renderFinalInvoices();
        }
        
        if (btn.dataset.target === '#invoices') {
          populateCustomerFilter();
        }
      });
    });

    function showLedgerTab(tabName) {
      $('#ledgerTab').style.display = 'none';
      $('#receiptTab').style.display = 'none';
      $('#paymentTab').style.display = 'none';
      
      $$('.ledger-btn').forEach(btn => btn.classList.remove('active'));
      
      $(`#${tabName}Tab`).style.display = 'block';
      $(`.ledger-btn.${tabName === 'ledger' ? 'statement' : tabName}`).classList.add('active');
      
      if (tabName === 'ledger') {
        $('#balanceDisplay').style.display = 'block';
        updateBalanceDisplay();
      } else {
        $('#balanceDisplay').style.display = 'none';
      }
    }

    function selectPaymentMethod(method) {
      $$('.payment-method').forEach(m => m.classList.remove('active'));
      $(`.payment-method[data-method="${method}"]`).classList.add('active');
      currentPaymentMethod = method;
      
      if (method === 'آجل') {
        $('#paidAmountContainer').style.display = 'grid';
      } else {
        $('#paidAmountContainer').style.display = 'none';
        $('#paidAmount').value = '';
      }
      
      recalcCurrentInvoice();
    }
    
    function selectInvoiceStatus(status) {
      $$('.invoice-status-btn').forEach(b => b.classList.remove('active'));
      $(`.invoice-status-btn[data-status="${status}"]`).classList.add('active');
      currentInvoiceStatus = status;
    }

    function hidePrintArea() {
      $('#printArea').style.display = 'none';
    }

    // ===== Renderers =====
    function renderStats(){
      $('#statItems').textContent = items.length;
      $('#statCustomers').textContent = customers.length;
      $('#statInvoices').textContent = invoices.length;
      
      let totalSales = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
      let quickStatsHTML = `
        <div>إجمالي المبيعات: <b>${formatMoney(totalSales)}</b></div>
        <div>عدد العملاء النشطين: <b class="ltr-number">${customers.filter(c => c.ledger && c.ledger.length > 0).length}</b></div>
        <div>أعلى صنف مبيعاً: <b>${getTopSellingItem()}</b></div>
      `;
      $('#quickStats').innerHTML = quickStatsHTML;
      
      let recentActivitiesHTML = '';
      const recentInvoices = [...invoices].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
      
      recentInvoices.forEach(inv => {
        recentActivitiesHTML += `
          <div style="padding:8px;border-bottom:1px solid #eee">
            <div>فاتورة ${inv.customer} - ${formatMoney(inv.totalAmount, inv.currency)}</div>
            <div class="muted">${new Date(inv.date).toLocaleString('ar-EG')}</div>
          </div>
        `;
      });
      
      $('#recentActivities').innerHTML = recentActivitiesHTML || '<div class="muted">لا توجد حركات حديثة</div>';
    }
    
    function getTopSellingItem() {
      if (invoices.length === 0) return 'لا يوجد';
      
      const itemCount = {};
      invoices.forEach(inv => {
        inv.items.forEach(item => {
          itemCount[item.name] = (itemCount[item.name] || 0) + item.qty;
        });
      });
      
      const topItem = Object.keys(itemCount).reduce((a, b) => 
        itemCount[a] > itemCount[b] ? a : b, Object.keys(itemCount)[0]);
      
      return topItem || 'لا يوجد';
    }

    function renderItems(){
      const tbody = document.querySelector('#itemsTableBody');
      tbody.innerHTML = '';
      
      if (items.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center">لا توجد أصناف</td></tr>';
        return;
      }
      
      items.forEach((item, i) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="ltr-number">${i+1}</td>
          <td>${escapeHtml(item.name)}</td>
          <td>${escapeHtml(item.unit)}</td>
          <td class="ltr-number">${item.purchasePrice.toLocaleString('en-US')}</td>
          <td class="ltr-number">${item.price.toLocaleString('en-US')}</td>
          <td class="ltr-number">${item.profit.toLocaleString('en-US')}</td>
          <td class="ltr-number ${item.stock === 0 ? 'negative' : ''}">${item.stock}</td>
          <td>
            <button class="small" onclick="editItem(${i})"><i class="fas fa-edit"></i> تعديل</button>
            <button class="small danger" onclick="deleteItem(${i})"><i class="fas fa-trash"></i> حذف</button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    }
    
    function calculateProfit() {
      const purchasePrice = parseNumber($('#purchasePrice').value);
      const salePrice = parseNumber($('#itemPrice').value);
      const profit = salePrice - purchasePrice;
      $('#profit').value = profit;
    }
    
    function renderCustomers(){
      const tbody = document.querySelector('#customersTableBody');
      tbody.innerHTML = '';
      
      if (customers.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center">لا توجد عملاء</td></tr>';
        return;
      }
      
      customers.forEach((c, i) => {
        const balance = calculateCustomerBalance(c);
        const balanceClass = balance >= 0 ? 'positive' : 'negative';
        const balanceText = balance >= 0 ? 
          `له: ${formatMoney(Math.abs(balance), c.currency)}` : 
          `عليه: ${formatMoney(Math.abs(balance), c.currency)}`;
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="ltr-number">${i+1}</td>
          <td>${escapeHtml(c.name)}</td>
          <td class="ltr-number">${formatPhoneNumber(c.countryCode, c.phone)}</td>
          <td>${escapeHtml(c.currency)}</td>
          <td class="${balanceClass}">${balanceText}</td>
          <td>
            <div class="customer-actions">
              <button class="small" onclick="showCustomerLedger(${i})"><i class="fas fa-file-invoice"></i> كشف حساب</button>
              <button class="small" onclick="editCustomer(${i})"><i class="fas fa-edit"></i></button>
              <button class="small danger" onclick="deleteCustomer(${i})"><i class="fas fa-trash"></i></button>
              <button class="action-btn whatsapp" onclick="sendWhatsApp('${c.countryCode}${c.phone}', '${c.name}')" title="إرسال فاتورة عبر واتساب"><i class="fab fa-whatsapp"></i></button>
              <button class="action-btn sms" onclick="sendSMS('${c.countryCode}${c.phone}', '${c.name}')" title="إرسال فاتورة عبر SMS"><i class="fas fa-sms"></i></button>
              <button class="action-btn call" onclick="callCustomer('${c.countryCode}${c.phone}')" title="اتصال بالعميل"><i class="fas fa-phone"></i></button>
            </div>
          </td>`;
        tbody.appendChild(tr);
      });

      const sel = $('#invoiceCustomer');
      sel.innerHTML = '<option value="">-- اختر العميل --</option>' + 
        customers.map(c => `<option value="${c.id}" data-currency="${c.currency}">${escapeHtml(c.name)} (${escapeHtml(c.currency)})</option>`).join('');
      
      populateCustomerFilter();
    }
    
    function populateCustomerFilter() {
      const sel = $('#invoiceCustomerFilter');
      sel.innerHTML = '<option value="">جميع العملاء</option>' + 
        customers.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    }
    
    function calculateCustomerBalance(customer) {
      if (!customer.ledger || customer.ledger.length === 0) return 0;
      
      return customer.ledger.reduce((balance, entry) => {
        if (entry.type === 'فاتورة' || entry.type === 'سند صرف') {
          return balance - entry.amount;
        } else if (entry.type === 'سند قبض') {
          return balance + entry.amount;
        }
        return balance;
      }, 0);
    }
    
    function showCustomerLedger(index) {
      const customer = customers[index];
      currentCustomerLedger = customer;
      
      $('#customerLedgerSection').style.display = 'block';
      $('#ledgerCustomerName').textContent = customer.name;
      
      renderCustomerLedger(customer);
      
      document.getElementById('customerLedgerSection').scrollIntoView({behavior: 'smooth'});
    }
    
    function renderCustomerLedger(customer) {
      const tbody = document.querySelector('#ledgerTableBody');
      tbody.innerHTML = '';
      
      if (!customer.ledger || customer.ledger.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center">لا توجد حركات</td></tr>';
        return;
      }
      
      const sortedLedger = [...customer.ledger].sort((a, b) => new Date(b.date) - new Date(a.date));
      
      let runningBalance = 0;
      const ledgerWithBalance = sortedLedger.map(entry => {
        if (entry.type === 'فاتورة' || entry.type === 'سند صرف') {
          runningBalance -= entry.amount;
        } else if (entry.type === 'سند قبض') {
          runningBalance += entry.amount;
        }
        return {...entry, balance: runningBalance};
      }).reverse();
      
      ledgerWithBalance.forEach(entry => {
        if (currentLedgerCurrency !== 'ALL' && entry.currency !== currentLedgerCurrency) {
          return;
        }
        
        const tr = document.createElement('tr');
        const isPositive = entry.type === 'سند قبض';
        
        tr.innerHTML = `
          <td>${new Date(entry.date).toLocaleString('ar-EG')}</td>
          <td>${entry.type}</td>
          <td>${entry.description || '-'}</td>
          <td>${entry.currency || customer.currency}</td>
          <td class="ltr-number">${(entry.type === 'فاتورة' || entry.type === 'سند صرف') ? entry.amount.toLocaleString('en-US') : '-'}</td>
          <td class="ltr-number">${entry.type === 'سند قبض' ? entry.amount.toLocaleString('en-US') : '-'}</td>
          <td class="ltr-number">${entry.balance.toLocaleString('en-US')}</td>
          <td class="ltr-number">${entry.refInvoiceId ? entry.refInvoiceId : '-'}</td>
          <td>
            ${entry.type !== 'فاتورة' ? `
              <button class="small" onclick="editTransaction('${customer.id}', '${entry.id}')"><i class="fas fa-edit"></i></button>
              <button class="small danger" onclick="deleteTransaction('${customer.id}', '${entry.id}')"><i class="fas fa-trash"></i></button>
            ` : ''}
          </td>
        `;
        tbody.appendChild(tr);
      });
      
      updateBalanceDisplay();
    }
    
    function updateBalanceDisplay() {
      if (!currentCustomerLedger) return;
      
      const balance = calculateCustomerBalance(currentCustomerLedger);
      const balanceDisplay = $('#balanceDisplay');
      
      if (balance === 0) {
        balanceDisplay.className = 'balance-display';
        balanceDisplay.innerHTML = 'الرصيد متوازن (صفر)';
      } else if (balance > 0) {
        balanceDisplay.className = 'balance-display balance-positive';
        balanceDisplay.innerHTML = `العميل ${currentCustomerLedger.name} له رصيد: ${formatMoney(balance, currentCustomerLedger.currency)}`;
      } else {
        balanceDisplay.className = 'balance-display balance-negative';
        balanceDisplay.innerHTML = `العميل ${currentCustomerLedger.name} عليه دين: ${formatMoney(Math.abs(balance), currentCustomerLedger.currency)}`;
      }
    }

    function renderInvoices(){
      const tbody = document.querySelector('#invoicesTableBody');
      tbody.innerHTML = '';
      
      if (invoices.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center">لا توجد فواتير</td></tr>';
        return;
      }
      
      invoices.forEach((inv, i) => {
        const customer = customers.find(c => c.id === inv.customerId);
        const customerName = customer ? customer.name : 'عميل نقدي';
        const statusText = getInvoiceStatusText(inv.status);
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="ltr-number">${i+1}</td>
          <td class="ltr-number">${inv.invoiceNumber}</td>
          <td>${new Date(inv.date).toLocaleString('ar-EG')}</td>
          <td>${escapeHtml(customerName)}</td>
          <td>${inv.paymentMethod || 'نقدي'}</td>
          <td>${statusText}</td>
          <td>${inv.currency}</td>
          <td class="ltr-number">${inv.totalAmount.toLocaleString('en-US')}</td>
          <td>
            <div class="customer-actions">
              <button class="small" onclick="previewInvoice(${i})"><i class="fas fa-eye"></i> عرض</button>
              ${inv.status !== 'final' ? `<button class="small" onclick="editExistingInvoice(${i})"><i class="fas fa-edit"></i> تعديل</button>` : ''}
              <button class="small danger" onclick="deleteInvoice(${i})"><i class="fas fa-trash"></i></button>
              <button class="action-btn whatsapp" onclick="sendInvoiceWhatsApp(${i})" title="إرسال الفاتورة عبر واتساب"><i class="fab fa-whatsapp"></i></button>
              <button class="action-btn sms" onclick="sendInvoiceSMS(${i})" title="إرسال الفاتورة عبر SMS"><i class="fas fa-sms"></i></button>
            </div>
          </td>`;
        tbody.appendChild(tr);
      });
    }
    
    function renderFinalInvoices() {
      const tbody = document.querySelector('#finalInvoicesTableBody');
      tbody.innerHTML = '';
      
      const finalInvoices = invoices.filter(inv => inv.status === 'final');
      
      if (finalInvoices.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center">لا توجد فواتير نهائية</td></tr>';
        return;
      }
      
      finalInvoices.forEach((inv, i) => {
        const customer = customers.find(c => c.id === inv.customerId);
        const customerName = customer ? customer.name : 'عميل نقدي';
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="ltr-number">${i+1}</td>
          <td class="ltr-number">${inv.invoiceNumber}</td>
          <td>${new Date(inv.date).toLocaleString('ar-EG')}</td>
          <td>${escapeHtml(customerName)}</td>
          <td>${inv.paymentMethod || 'نقدي'}</td>
          <td>${getInvoiceStatusText(inv.status)}</td>
          <td class="ltr-number">${inv.totalAmount.toLocaleString('en-US')}</td>
          <td>
            <button class="small" onclick="unpostInvoice(${i})"><i class="fas fa-undo"></i> إلغاء الترحيل</button>
          </td>`;
        tbody.appendChild(tr);
      });
    }
    
    function getInvoiceStatusText(status) {
      switch(status) {
        case 'suspended': return 'معلق';
        case 'non-final': return 'غير نهائي';
        case 'final': return 'نهائي';
        default: return 'غير محدد';
      }
    }
    
    function filterItems() {
      const searchTerm = $('#itemSearch').value.toLowerCase();
      const resultsContainer = $('#itemSearchResults');
      
      if (searchTerm.length < 2) {
        resultsContainer.style.display = 'none';
        return;
      }
      
      const filteredItems = items.filter(item => 
        item.name.toLowerCase().includes(searchTerm) && item.stock > 0
      );
      
      if (filteredItems.length === 0) {
        resultsContainer.innerHTML = '<div class="search-result-item">لا توجد نتائج</div>';
        resultsContainer.style.display = 'block';
        return;
      }
      
      resultsContainer.innerHTML = filteredItems.map(item => `
        <div class="search-result-item" data-id="${item.id}" data-name="${item.name}" data-unit="${item.unit||''}" data-price="${item.price || 0}" data-stock="${item.stock || 0}">
          ${item.name} - ${item.unit} ${item.price ? `(<span class="ltr-number">${item.price.toLocaleString('en-US')}</span>)` : ''}
          <span class="muted">المخزن: ${item.stock}</span>
        </div>
      `).join('');
      
      resultsContainer.style.display = 'block';
      
      $$('.search-result-item').forEach(item => {
        item.addEventListener('click', () => {
          const itemId = item.dataset.id;
          const itemName = item.dataset.name;
          const itemUnit = item.dataset.unit;
          const itemPrice = item.dataset.price;
          const itemStock = item.dataset.stock;
          
          $('#itemSearch').value = itemName;
          $('#invoiceUnit').value = itemUnit;
          $('#invoiceUnitPrice').value = itemPrice;
          
          if (itemStock == 0) {
            showAlert('الكمية نفذت من هذا الصنف');
            return;
          }
          
          resultsContainer.style.display = 'none';
          recalcCurrentInvoice();
        });
      });
    }
    
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-container')) {
        $('#itemSearchResults').style.display = 'none';
      }
    });

    // ===== CRUD & Actions =====
    
    function handleSaveItem(){
      const name = $('#itemName').value.trim();
      const unit = $('#itemUnit').value;
      const purchasePrice = parseNumber($('#purchasePrice').value);
      const price = parseNumber($('#itemPrice').value);
      const profit = parseNumber($('#profit').value);
      const stock = parseNumber($('#stockQuantity').value);

      if(!name) return showAlert('أدخل اسم الصنف');
      if(!unit) return showAlert('أدخل الوحدة');
      if(purchasePrice <= 0) return showAlert('أدخل سعر الشراء');
      if(price <= 0) return showAlert('أدخل سعر البيع');
      if(profit < 0) return showAlert('الربح غير صحيح');
      if(stock < 0) return showAlert('الكمية غير صحيحة');

      if (editingIndex !== null && items[editingIndex]) {
        // تحديث الصنف الموجود
        items[editingIndex] = {
          ...items[editingIndex],
          name,
          unit,
          purchasePrice,
          price,
          profit,
          stock
        };
        showAlert('تم تحديث الصنف بنجاح');
      } else {
        // إضافة صنف جديد
        const newItem = {
          id: nextItemId++,
          name,
          unit,
          purchasePrice,
          price,
          profit,
          stock
        };
        items.push(newItem);
        showAlert('تم إضافة الصنف بنجاح');
      }

      DB.set('items', items);
      DB.set('nextItemId', nextItemId);

      // إعادة تهيئة الحقول
      $('#itemName').value = '';
      $('#purchasePrice').value = '';
      $('#itemPrice').value = '';
      $('#profit').value = '';
      $('#stockQuantity').value = '';

      // إعادة الحالة
      editingIndex = null;

      renderItems(); 
      renderStats();
    }
    function editItem(i){
      const it = items[i];
      $('#itemName').value = it.name;
      $('#itemUnit').value = it.unit;
      $('#purchasePrice').value = it.purchasePrice;
      $('#itemPrice').value = it.price;
      $('#profit').value = it.profit;
      $('#stockQuantity').value = it.stock;
      
      editingIndex = i;
      
      document.getElementById('items').scrollIntoView({behavior: 'smooth'});
    }

    function deleteItem(i){
      if(!confirm('هل تريد حذف الصنف؟')) return;
      items.splice(i,1);
      DB.set('items', items);
      renderItems(); 
      renderStats();
      showAlert('تم حذف الصنف بنجاح');
    }

    function handleAddCustomer(){
      if(customers.length >= 100 && plan.type === 'free'){
        openSubscribe();
        return;
      }
      
      const name = $('#customerName').value.trim();
      const countryCode = $('#customerCountryCode').value;
      const phone = $('#customerPhone').value.replace(/\D/g, '');
      const currency = $('#customerCurrency').value;
      
      if(!name) return showAlert('أدخل اسم العميل');
      if(!phone) return showAlert('أدخل رقم الهاتف');
      
      const newCustomer = {
        id: Date.now().toString(),
        name, 
        countryCode, 
        phone, 
        currency, 
        ledger: []
      };
      
      customers.push(newCustomer);
      DB.set('customers', customers);
      
      $('#customerName').value = ''; 
      $('#customerPhone').value = '';
      
      renderCustomers(); 
      renderStats();
      showAlert('تم إضافة العميل بنجاح');
    }

    function editCustomer(i){
      const c = customers[i];
      $('#customerName').value = c.name;
      $('#customerCountryCode').value = c.countryCode;
      $('#customerPhone').value = c.phone;
      $('#customerCurrency').value = c.currency;
      
      editingIndex = i;
      
      document.getElementById('customers').scrollIntoView({behavior: 'smooth'});
    }

    function deleteCustomer(i){
      if(!confirm('هل تريد حذف العميل؟')) return;
      customers.splice(i,1);
      DB.set('customers', customers);
      renderCustomers(); 
      renderStats();
      showAlert('تم حذف العميل بنجاح');
    }

    function handleAddInvoiceItem(){
      const customerId = $('#invoiceCustomer').value;
      const searchTerm = $('#itemSearch').value;
      const qty = parseNumber($('#invoiceQty').value);
      const price = parseNumber($('#invoiceUnitPrice').value);
      const unit = $('#invoiceUnit').value;
      
      if(!customerId) return showAlert('اختر العميل');
      if(!searchTerm) return showAlert('اختر الصنف');
      if(qty <= 0) return showAlert('ادخل كمية صحيحة');
      if(price <= 0) return showAlert('ادخل سعر الوحدة');
      
      const item = items.find(i => i.name === searchTerm);
      if (!item) return showAlert('الصنف غير موجود');
      
      if (item.stock < qty) {
        showAlert(`الكمية غير متوفرة. المتاح: ${item.stock}`);
        return;
      }
      
      const total = qty * price;
      
      const existingItemIndex = currentInvoiceItems.findIndex(i => i.itemId === item.id);
      
      if (existingItemIndex !== -1) {
        currentInvoiceItems[existingItemIndex].qty += qty;
        currentInvoiceItems[existingItemIndex].total = currentInvoiceItems[existingItemIndex].qty * currentInvoiceItems[existingItemIndex].price;
      } else {
        currentInvoiceItems.push({
          itemId: item.id,
          item: item.name,
          qty,
          unit,
          price,
          total
        });
      }
      
      renderCurrentInvoiceItems();
      
      $('#itemSearch').value = '';
      $('#invoiceQty').value = 1;
      $('#invoiceUnitPrice').value = '';
      $('#invoiceUnit').value = '';
      
      recalcCurrentInvoice();
    }
    
    function renderCurrentInvoiceItems() {
      const tbody = document.querySelector('#invoiceItemsTableBody');
      tbody.innerHTML = '';
      
      if (currentInvoiceItems.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center">لا توجد أصناف في الفاتورة</td></tr>';
        $('#invoiceSummary').style.display = 'none';
        return;
      }
      
      currentInvoiceItems.forEach((item, i) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="ltr-number">${i+1}</td>
          <td colspan="2">${escapeHtml(item.item)}</td>
          <td class