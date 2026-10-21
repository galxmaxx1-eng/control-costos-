(function () {
    "use strict";

    var CORRECT_PIN = "1992";

    // -------------------------------------------------------------
    // CONFIGURACIÓN DE FIREBASE REALTIME DATABASE
    // -------------------------------------------------------------
    var firebaseConfig = {
        apiKey: "AIzaSyYOUR_API_KEY",
        authDomain: "sabor-chapin-go.firebaseapp.com",
        databaseURL: "https://sabor-chapin-go-default-rtdb.firebaseio.com",
        projectId: "sabor-chapin-go",
        storageBucket: "sabor-chapin-go.appspot.com",
        messagingSenderId: "123456789",
        appId: "1:123456789:web:abcdef"
    };

    var db = null;
    try {
        if (window.firebase && !firebase.apps.length) {
            firebase.initializeApp(firebaseConfig);
            db = firebase.database();
            
            // Sincronización en vivo entre dispositivos
            db.ref("expenses").on("value", function(snapshot) {
                var data = snapshot.val();
                if (data) {
                    expenses = data;
                    localStorage.setItem("chapin_expenses", JSON.stringify(expenses));
                    updateUI();
                }
            });

            db.ref("archivedDays").on("value", function(snapshot) {
                var data = snapshot.val();
                if (data) {
                    archivedDays = data;
                    localStorage.setItem("chapin_archived_days", JSON.stringify(archivedDays));
                    renderArchivedDays();
                }
            });
        }
    } catch (e) {
        console.log("Firebase no configurado aún o en modo local.");
    }

    var defaultCatalog = {
        "Desechables": [
            "Vaso Europort para café de 10 oz con tapadera",
            "Vaso de plástico de 16 oz con tapadera para licuados",
            "Pajillas con forro",
            "Platos con división biodegradables grandes",
            "Tenedores", "Cuchillos", "Cucharas",
            "Bolsa para basura blanca", "Film para envoltura de panes",
            "Servilletas", "Onceros", "Bolsa plástica de media libra", "Bolsa transparente de 2 lb"
        ],
        "Abarrotería": [
            "Azúcar", "Azúcar en sobre morena", "Azúcar en sobre Splenda",
            "Sazón completo", "Salchicha", "Consomé de pollo", "Sal de ajo",
            "Sal de cebolla", "Saborín", "Pimienta", "Granola", "Huevos",
            "Aceite", "Mezcla de panqueques", "Mantequilla", "Miel de abeja",
            "Miel de maple", "Cereal chocokrispis", "Cereal zucaritas", "Jalea de fresa",
            "Nutella", "Pan sándwich", "Mostaza", "Mayonesa", "Nescafé", "Frijol"
        ],
        "Lácteos": ["Leche Nutri Corona", "Crema", "Queso fresco", "Yogur natural", "Yogur de sabor", "Jamón de pavo", "Queso Kraft", "Queso crema"],
        "Carnes": ["Carne para bistec", "Chorizo", "Longaniza", "Pollo", "Salchicha especial"],
        "Frutas": ["Papaya", "Piña", "Melón", "Fresa", "Banano", "Uva", "Kiwi", "Manzana verde", "Naranja"],
        "Verduras": ["Tomate", "Cebolla", "Chile pimiento", "Repollo (para shucos)", "Lechuga", "Plátano", "Aguacate (para guacamol)", "Perejil", "Cilantro"],
        "Panadería": ["Pan francés", "Pan baguette", "Pan para hot dog / shuco", "Pan sándwich"],
        "CajaChica": ["Gasolina / Transporte", "Gas propano", "Empaques Extra", "Varios"]
    };

    var catalog = defaultCatalog;
    var currentCategory = "Desechables";
    var totalBudget = 3000.00;
    var expenses = [];
    var mermas = [];
    var archivedDays = [];
    var currentSelectedDay = null;

    // Carga de datos unificada con la misma versión de almacenamiento
    try {
        var savedCatalog = localStorage.getItem("chapin_catalog_v11");
        if (savedCatalog) { catalog = JSON.parse(savedCatalog); }
    } catch (err) { catalog = defaultCatalog; }

    try {
        var savedBudget = localStorage.getItem("chapin_budget");
        if (savedBudget) { totalBudget = parseFloat(savedBudget) || 3000.00; }
    } catch (err) { totalBudget = 3000.00; }

    try {
        var savedExpenses = localStorage.getItem("chapin_expenses");
        if (savedExpenses) { expenses = JSON.parse(savedExpenses) || []; }
    } catch (err) { expenses = []; }

    try {
        var savedMermas = localStorage.getItem("chapin_mermas");
        if (savedMermas) { mermas = JSON.parse(savedMermas) || []; }
    } catch (err) { mermas = []; }

    try {
        var savedArchives = localStorage.getItem("chapin_archived_days");
        if (savedArchives) { archivedDays = JSON.parse(savedArchives) || []; }
    } catch (err) { archivedDays = []; }

    document.addEventListener("DOMContentLoaded", function () {
        var loginScreen = document.getElementById("loginScreen");
        var appContent = document.getElementById("appContent");
        var pinInput = document.getElementById("pinInput");
        var loginBtn = document.getElementById("loginBtn");
        var loginError = document.getElementById("loginError");
        var logoutBtn = document.getElementById("logoutBtn");

        var voiceBtn = document.getElementById("voiceBtn");
        var voiceStatus = document.getElementById("voiceStatus");

        var quickCatalogTitle = document.getElementById("quickCatalogTitle");
        var quickCatalogList = document.getElementById("quickCatalogList");

        var currentModuleTitle = document.getElementById("currentModuleTitle");
        var moduleHistoryTitle = document.getElementById("moduleHistoryTitle");
        var moduleItemList = document.getElementById("moduleItemList");
        var moduleItemInput = document.getElementById("moduleItemInput");
        var moduleExpenseForm = document.getElementById("moduleExpenseForm");
        var moduleAmount = document.getElementById("moduleAmount");
        var newCatalogItemInput = document.getElementById("newCatalogItemInput");
        var addCatalogItemBtn = document.getElementById("addCatalogItemBtn");

        var budgetInput = document.getElementById("budgetInput");
        var setBudgetBtn = document.getElementById("setBudgetBtn");
        var totalSpentEl = document.getElementById("totalSpent");
        var remainingBudgetEl = document.getElementById("remainingBudget");
        var moduleExpenseGrid = document.getElementById("moduleExpenseGrid");
        var clearExpensesBtn = document.getElementById("clearExpensesBtn");
        var archiveDayBtn = document.getElementById("archiveDayBtn");

        var printModuleReportBtn = document.getElementById("printModuleReportBtn");
        var printGeneralReportBtn = document.getElementById("printGeneralReportBtn");
        var printArea = document.getElementById("printArea");

        var tabCostosBtn = document.getElementById("tabCostosBtn");
        var tabEscandalloBtn = document.getElementById("tabEscandalloBtn");
        var tabMermasBtn = document.getElementById("tabMermasBtn");
        var tabArchivosBtn = document.getElementById("tabArchivosBtn");

        var costosSection = document.getElementById("costosSection");
        var escandalloSection = document.getElementById("escandalloSection");
        var mermasSection = document.getElementById("mermasSection");
        var archivosSection = document.getElementById("archivosSection");

        var dayDetailModal = document.getElementById("dayDetailModal");
        var modalDayTitle = document.getElementById("modalDayTitle");
        var modalDaySubtitle = document.getElementById("modalDaySubtitle");
        var modalDayItems = document.getElementById("modalDayItems");
        var modalCloseBtn = document.getElementById("modalCloseBtn");
        var modalPrintPdfBtn = document.getElementById("modalPrintPdfBtn");

        function showToolTab(activeBtn, activeSec) {
            [tabCostosBtn, tabEscandalloBtn, tabMermasBtn, tabArchivosBtn].forEach(function(b) { if(b) b.classList.remove("active"); });
            [costosSection, escandalloSection, mermasSection, archivosSection].forEach(function(s) { if(s) s.classList.add("hidden"); });
            if (activeBtn) activeBtn.classList.add("active");
            if (activeSec) activeSec.classList.remove("hidden");
        }

        if (tabCostosBtn) tabCostosBtn.addEventListener("click", function () { showToolTab(tabCostosBtn, costosSection); });
        if (tabEscandalloBtn) tabEscandalloBtn.addEventListener("click", function () { showToolTab(tabEscandalloBtn, escandalloSection); });
        if (tabMermasBtn) tabMermasBtn.addEventListener("click", function () { showToolTab(tabMermasBtn, mermasSection); });
        if (tabArchivosBtn) tabArchivosBtn.addEventListener("click", function () { showToolTab(tabArchivosBtn, archivosSection); renderArchivedDays(); });

        function showToast(msg) {
            var toast = document.getElementById("toastNotification");
            if (toast) {
                toast.textContent = msg;
                toast.classList.remove("hidden");
                setTimeout(function () { toast.classList.add("hidden"); }, 2000);
            }
        }

        function syncToFirebase(node, data) {
            if (db) {
                try { db.ref(node).set(data); } catch (e) { console.log(e); }
            }
        }

        function checkPin() {
            if (pinInput && pinInput.value === CORRECT_PIN) {
                if (loginScreen) { loginScreen.classList.add("hidden"); }
                if (appContent) { appContent.classList.remove("hidden"); }
                initApp();
            } else if (loginError) {
                loginError.textContent = "Clave incorrecta.";
                if (pinInput) { pinInput.value = ""; }
            }
        }

        if (loginBtn) { loginBtn.addEventListener("click", checkPin); }
        if (pinInput) {
            pinInput.addEventListener("keypress", function (e) {
                if (e.key === "Enter") { checkPin(); }
            });
        }

        if (logoutBtn) {
            logoutBtn.addEventListener("click", function () {
                if (appContent) { appContent.classList.add("hidden"); }
                if (loginScreen) { loginScreen.classList.remove("hidden"); }
                if (pinInput) { pinInput.value = ""; }
            });
        }

        if (voiceBtn) {
            var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (SpeechRecognition) {
                var recognition = new SpeechRecognition();
                recognition.lang = 'es-GT';

                voiceBtn.addEventListener('click', function () {
                    recognition.start();
                    if (voiceStatus) { voiceStatus.textContent = "🎙️ Escuchando... Dicta tu compra."; }
                });

                recognition.onresult = function (event) {
                    var transcript = event.results[0][0].transcript;
                    if (voiceStatus) { voiceStatus.textContent = 'Procesado: "' + transcript + '"'; }
                    processVoiceInput(transcript);
                };

                recognition.onerror = function () {
                    if (voiceStatus) { voiceStatus.textContent = "Error al escuchar el micrófono."; }
                };
            } else {
                if (voiceStatus) { voiceStatus.textContent = "Reconocimiento de voz no soportado."; }
            }
        }

        function processVoiceInput(text) {
            var lower = text.toLowerCase();
            var numbers = lower.match(/\d+(\.\d+)?/);
            var amount = numbers ? parseFloat(numbers[0]) : null;

            if (amount && moduleAmount) { moduleAmount.value = String(amount); }
            if (moduleItemInput) { moduleItemInput.value = text; }
        }

        function initApp() {
            if (budgetInput) { budgetInput.value = String(totalBudget); }
            setupNavigation();
            loadModule(currentCategory);
            updateUI();
        }

        function setupNavigation() {
            var navButtons = document.querySelectorAll(".nav-btn");
            navButtons.forEach(function (btn) {
                btn.addEventListener("click", function () {
                    navButtons.forEach(function (b) { b.classList.remove("active"); });
                    btn.classList.add("active");
                    var cat = btn.getAttribute("data-cat");
                    if (cat) {
                        currentCategory = cat;
                        loadModule(currentCategory);
                    }
                });
            });
        }

        function loadModule(category) {
            if (quickCatalogTitle) { quickCatalogTitle.textContent = "📋 Insumos de " + category; }
            if (currentModuleTitle) { currentModuleTitle.textContent = "Registro Individual en " + category; }
            if (moduleHistoryTitle) { moduleHistoryTitle.textContent = "Compras Registradas en " + category; }
            if (printModuleReportBtn) { printModuleReportBtn.textContent = "📄 Reporte de " + category; }
            if (moduleItemInput) { moduleItemInput.value = ""; }
            if (moduleAmount) { moduleAmount.value = ""; }

            if (moduleItemList) {
                moduleItemList.innerHTML = "";
                var items = catalog[category] || [];
                items.forEach(function (item) {
                    var option = document.createElement("option");
                    option.value = item;
                    moduleItemList.appendChild(option);
                });
            }

            renderSidePanelList(category);
            renderModuleExpenses();
        }

        function renderSidePanelList(category) {
            if (!quickCatalogList) { return; }
            quickCatalogList.innerHTML = "";
            var items = catalog[category] || [];

            if (items.length === 0) {
                quickCatalogList.innerHTML = '<p style="color:var(--text-secondary); font-size:0.85rem;">No hay insumos guardados en esta categoría.</p>';
                return;
            }

            items.forEach(function (itemName, index) {
                var card = document.createElement("div");
                card.className = "quick-item-card";
                
                var qtyId = "quick_qty_" + index;
                var unitId = "quick_unit_" + index;
                var priceId = "quick_price_" + index;

                card.innerHTML = `
                    <div class="quick-item-title">${itemName}</div>
                    <div class="quick-item-inputs">
                        <input type="number" id="${qtyId}" placeholder="Cant." value="1" min="1" style="width:55px; text-align:center;">
                        <select id="${unitId}">
                            <option value="Uds">Uds</option>
                            <option value="Lb">Lb</option>
                            <option value="Bote">Bote</option>
                            <option value="Fardo">Fardo</option>
                            <option value="Caja">Caja</option>
                            <option value="Arroba">Arroba</option>
                            <option value="Cartón">Cartón</option>
                            <option value="Ciento">Ciento</option>
                            <option value="Docena">Docena</option>
                            <option value="Galón">Galón</option>
                            <option value="Sobre">Sobre</option>
                            <option value="Paquete">Paquete</option>
                            <option value="Bolsa">Bolsa</option>
                        </select>
                        <span style="color:var(--accent); font-weight:bold;">Q</span>
                        <input type="number" id="${priceId}" placeholder="0.00" step="0.01" style="width:70px; text-align:center;">
                        <button class="btn-quick-add btn-effect" type="button">+</button>
                    </div>
                `;

                var addBtn = card.querySelector(".btn-quick-add");
                addBtn.addEventListener("click", function () {
                    var qtyInput = document.getElementById(qtyId);
                    var unitInput = document.getElementById(unitId);
                    var priceInput = document.getElementById(priceId);

                    var qtyVal = parseFloat(qtyInput.value) || 1;
                    var unitVal = unitInput.value;
                    var priceVal = parseFloat(priceInput.value);

                    if (!isNaN(priceVal) && priceVal > 0) {
                        var fullDescription = itemName + " (" + qtyVal + " " + unitVal + ")";
                        expenses.push({
                            id: Date.now(),
                            category: currentCategory,
                            item: fullDescription,
                            amount: priceVal,
                            date: new Date().toISOString()
                        });
                        localStorage.setItem("chapin_expenses", JSON.stringify(expenses));
                        syncToFirebase("expenses", expenses);

                        // Limpieza inmediata de campos
                        priceInput.value = "";
                        qtyInput.value = "1";
                        unitInput.selectedIndex = 0;

                        showToast("✅ ¡Guardado! " + fullDescription);
                        updateUI();
                    } else {
                        alert("Ingresa un monto válido en quetzales para " + itemName);
                    }
                });

                quickCatalogList.appendChild(card);
            });
        }

        if (addCatalogItemBtn) {
            addCatalogItemBtn.addEventListener("click", function () {
                if (!newCatalogItemInput) { return; }
                var name = newCatalogItemInput.value.trim();
                if (name) {
                    if (!catalog[currentCategory]) { catalog[currentCategory] = []; }
                    if (catalog[currentCategory].indexOf(name) === -1) {
                        catalog[currentCategory].push(name);
                        localStorage.setItem("chapin_catalog_v11", JSON.stringify(catalog));
                        syncToFirebase("catalog", catalog);
                        showToast('"' + name + '" guardado');
                        newCatalogItemInput.value = "";
                        loadModule(currentCategory);
                    } else {
                        alert("Este insumo ya existe en esta categoría.");
                    }
                }
            });
        }

        if (moduleExpenseForm) {
            moduleExpenseForm.addEventListener("submit", function (e) {
                e.preventDefault();
                if (!moduleItemInput || !moduleAmount) { return; }

                var item = moduleItemInput.value.trim();
                var amount = parseFloat(moduleAmount.value);

                if (item && !isNaN(amount) && amount > 0) {
                    expenses.push({
                        id: Date.now(),
                        category: currentCategory,
                        item: item,
                        amount: amount,
                        date: new Date().toISOString()
                    });
                    localStorage.setItem("chapin_expenses", JSON.stringify(expenses));
                    syncToFirebase("expenses", expenses);
                    moduleItemInput.value = "";
                    moduleAmount.value = "";
                    showToast("✅ Gasto registrado");
                    updateUI();
                }
            });
        }

        if (setBudgetBtn) {
            setBudgetBtn.addEventListener("click", function () {
                if (!budgetInput) { return; }
                var val = parseFloat(budgetInput.value);
                if (!isNaN(val) && val >= 0) {
                    totalBudget = val;
                    localStorage.setItem("chapin_budget", String(totalBudget));
                    syncToFirebase("budget", totalBudget);
                    showToast("Presupuesto actualizado a Q" + totalBudget);
                    updateUI();
                }
            });
        }

        if (clearExpensesBtn) {
            clearExpensesBtn.addEventListener("click", function () {
                var userPin = prompt("🔒 Ingresa la clave para reiniciar los gastos:");
                if (userPin === CORRECT_PIN) {
                    if (confirm("¿Confirmas reiniciar la lista completa de gastos?")) {
                        expenses = [];
                        localStorage.removeItem("chapin_expenses");
                        syncToFirebase("expenses", []);
                        updateUI();
                        showToast("Gastos reiniciados");
                    }
                } else if (userPin !== null) {
                    alert("❌ Clave incorrecta.");
                }
            });
        }

        if (archiveDayBtn) {
            archiveDayBtn.addEventListener("click", function () {
                if (expenses.length === 0) {
                    alert("No hay compras registradas hoy para archivar.");
                    return;
                }
                var todayStr = new Date().toLocaleDateString("es-GT");
                var totalSpentDay = expenses.reduce(function (acc, curr) { return acc + curr.amount; }, 0);
                
                archivedDays.push({
                    id: Date.now(),
                    dateStr: todayStr,
                    total: totalSpentDay,
                    itemsCount: expenses.length,
                    expensesList: JSON.parse(JSON.stringify(expenses))
                });

                localStorage.setItem("chapin_archived_days", JSON.stringify(archivedDays));
                syncToFirebase("archivedDays", archivedDays);
                
                expenses = [];
                localStorage.removeItem("chapin_expenses");
                syncToFirebase("expenses", []);
                
                updateUI();
                showToast("📦 Compras del día archivadas con éxito");
            });
        }

        function renderArchivedDays() {
            var container = document.getElementById("archivedDaysContainer");
            if (!container) return;
            container.innerHTML = "";

            if (archivedDays.length === 0) {
                container.innerHTML = '<p style="color:var(--text-secondary); padding:10px 0;">No hay días archivados todavía.</p>';
                return;
            }

            archivedDays.forEach(function (day, index) {
                var card = document.createElement("div");
                card.className = "archived-day-card";
                card.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <strong>📅 ${day.dateStr}</strong>
                        <span style="color:var(--danger); font-weight:bold;">Total: Q${day.total.toFixed(2)}</span>
                    </div>
                    <p style="font-size:0.8rem; color:var(--text-secondary);">${day.itemsCount} compras registradas este día.</p>
                    <div class="day-card-actions">
                        <button class="btn-sm-view btn-effect" type="button">👁️ Ver Detalle</button>
                        <button class="btn-sm-delete btn-effect" type="button">🗑️ Eliminar</button>
                    </div>
                `;

                var viewBtn = card.querySelector(".btn-sm-view");
                viewBtn.addEventListener("click", function () {
                    openDayDetailModal(day);
                });

                var deleteBtn = card.querySelector(".btn-sm-delete");
                deleteBtn.addEventListener("click", function () {
                    var pin = prompt("🔒 PROTECCIÓN:\nIngresa la clave 1992 para eliminar este día archivado:");
                    if (pin === CORRECT_PIN) {
                        if (confirm("¿Estás seguro de eliminar el registro del " + day.dateStr + "?")) {
                            archivedDays.splice(index, 1);
                            localStorage.setItem("chapin_archived_days", JSON.stringify(archivedDays));
                            syncToFirebase("archivedDays", archivedDays);
                            renderArchivedDays();
                            showToast("Día archivado eliminado");
                        }
                    } else if (pin !== null) {
                        alert("❌ Clave incorrecta.");
                    }
                });

                container.appendChild(card);
            });
        }

        function openDayDetailModal(day) {
            currentSelectedDay = day;
            if (modalDayTitle) modalDayTitle.textContent = "📅 Compras del " + day.dateStr;
            if (modalDaySubtitle) modalDaySubtitle.textContent = day.itemsCount + " productos | Total Gastado: Q" + day.total.toFixed(2);
            
            if (modalDayItems) {
                modalDayItems.innerHTML = "";
                day.expensesList.forEach(function (exp) {
                    var row = document.createElement("div");
                    row.className = "modal-item-row";
                    row.innerHTML = '<span><b>' + exp.category + ':</b> ' + exp.item + '</span><strong>Q' + exp.amount.toFixed(2) + '</strong>';
                    modalDayItems.appendChild(row);
                });
            }

            if (dayDetailModal) dayDetailModal.classList.remove("hidden");
        }

        if (modalCloseBtn) {
            modalCloseBtn.addEventListener("click", function () {
                if (dayDetailModal) dayDetailModal.classList.add("hidden");
            });
        }

        if (modalPrintPdfBtn) {
            modalPrintPdfBtn.addEventListener("click", function () {
                if (!currentSelectedDay || !printArea) return;
                
                var html = '<div class="print-header"><h1>Sabor Chapín & Go</h1><p>Reporte de Compras Archivadas | Fecha: <strong>' + currentSelectedDay.dateStr + '</strong></p></div>';
                html += '<div class="print-summary"><div><strong>Total Gastado:</strong> Q' + currentSelectedDay.total.toFixed(2) + '</div><div><strong>Total Insumos:</strong> ' + currentSelectedDay.itemsCount + '</div></div>';
                html += '<div class="print-section"><table class="print-table"><thead><tr><th>Categoría</th><th>Insumo / Descripción</th><th style="text-align:right;">Monto (Q)</th></tr></thead><tbody>';

                currentSelectedDay.expensesList.forEach(function (exp) {
                    html += '<tr><td>' + exp.category + '</td><td>' + exp.item + '</td><td class="amount">Q' + exp.amount.toFixed(2) + '</td></tr>';
                });

                html += '</tbody></table></div>';
                printArea.innerHTML = html;
                window.print();
            });
        }

        var calcEscandalloBtn = document.getElementById("calcEscandalloBtn");
        if (calcEscandalloBtn) {
            calcEscandalloBtn.addEventListener("click", function () {
                var cost = parseFloat(document.getElementById("escCost").value) || 0;
                var price = parseFloat(document.getElementById("escPrice").value) || 0;
                var profit = price - cost;
                var margin = cost > 0 ? ((profit / cost) * 100).toFixed(1) : 0;

                var escResult = document.getElementById("escResult");
                var escProfit = document.getElementById("escProfit");
                var escMargin = document.getElementById("escMargin");

                if (escProfit) escProfit.textContent = "Q" + profit.toFixed(2);
                if (escMargin) escMargin.textContent = margin + "%";
                if (escResult) escResult.classList.remove("hidden");
            });
        }

        var mermaForm = document.getElementById("mermaForm");
        if (mermaForm) {
            mermaForm.addEventListener("submit", function (e) {
                e.preventDefault();
                var item = document.getElementById("mermaItem").value.trim();
                var amount = parseFloat(document.getElementById("mermaAmount").value);

                if (item && !isNaN(amount) && amount > 0) {
                    mermas.push({
                        id: Date.now(),
                        item: item,
                        amount: amount,
                        date: new Date().toLocaleDateString("es-GT")
                    });
                    localStorage.setItem("chapin_mermas", JSON.stringify(mermas));
                    syncToFirebase("mermas", mermas);
                    document.getElementById("mermaItem").value = "";
                    document.getElementById("mermaAmount").value = "";
                    renderMermas();
                    showToast("📉 Merma registrada");
                }
            });
        }

        function renderMermas() {
            var grid = document.getElementById("mermaListGrid");
            if (!grid) return;
            grid.innerHTML = "";
            mermas.forEach(function (m) {
                var card = document.createElement("div");
                card.className = "item-card-box";
                card.innerHTML = '<h4>' + m.item + '</h4><span>' + m.date + '</span><div class="price-tag">-Q' + m.amount.toFixed(2) + '</div>';
                grid.appendChild(card);
            });
        }

        function updateUI() {
            var totalSpent = expenses.reduce(function (acc, curr) { return acc + curr.amount; }, 0);
            var remaining = totalBudget - totalSpent;

            if (totalSpentEl) { totalSpentEl.textContent = "Q" + totalSpent.toFixed(2); }
            if (remainingBudgetEl) {
                remainingBudgetEl.textContent = "Q" + remaining.toFixed(2);
                remainingBudgetEl.style.color = remaining < 0 ? "#ef4444" : "#10b981";
            }

            renderModuleExpenses();
            renderMermas();
        }

        function renderModuleExpenses() {
            if (!moduleExpenseGrid) { return; }
            moduleExpenseGrid.innerHTML = "";
            var filtered = expenses.filter(function (e) { return e.category === currentCategory; });

            if (filtered.length === 0) {
                moduleExpenseGrid.innerHTML = '<p style="color:var(--text-secondary); font-size:0.85rem; padding:10px 0; grid-column: 1 / -1;">No hay compras registradas en esta categoría.</p>';
                return;
            }

            filtered.forEach(function (exp) {
                var card = document.createElement("div");
                card.className = "item-card-box";
                var dateFormatted = exp.date ? new Date(exp.date).toLocaleTimeString("es-GT", {hour: '2-digit', minute:'2-digit'}) : "";
                
                card.innerHTML = '<h4>' + exp.item + '</h4><span>' + exp.category + (dateFormatted ? ' • ' + dateFormatted : '') + '</span><div class="price-tag">-Q' + exp.amount.toFixed(2) + '</div>';
                moduleExpenseGrid.appendChild(card);
            });
        }

        if (printModuleReportBtn) {
            printModuleReportBtn.addEventListener("click", function () {
                if (!printArea) { return; }
                var moduleExpenses = expenses.filter(function (e) { return e.category === currentCategory; });
                var moduleTotal = moduleExpenses.reduce(function (acc, curr) { return acc + curr.amount; }, 0);
                var dateStr = new Date().toLocaleDateString("es-GT") + " " + new Date().toLocaleTimeString("es-GT", {hour: '2-digit', minute:'2-digit'});

                var html = '<div class="print-header"><h1>Sabor Chapín & Go</h1><p>Reporte Detallado por Módulo: <strong>' + currentCategory + '</strong></p><p>Fecha: ' + dateStr + '</p></div>';
                html += '<div class="print-summary"><div><strong>Categoría:</strong> ' + currentCategory + '</div><div><strong>Total Gastado:</strong> Q' + moduleTotal.toFixed(2) + '</div></div>';
                html += '<div class="print-section"><table class="print-table"><thead><tr><th>Insumo / Producto</th><th style="text-align:right;">Monto (Q)</th></tr></thead><tbody>';

                if (moduleExpenses.length === 0) {
                    html += '<tr><td colspan="2">No hay compras registradas.</td></tr>';
                } else {
                    moduleExpenses.forEach(function (exp) {
                        html += '<tr><td>' + exp.item + '</td><td class="amount">Q' + exp.amount.toFixed(2) + '</td></tr>';
                    });
                }

                html += '</tbody></table></div>';
                printArea.innerHTML = html;
                window.print();
            });
        }

        if (printGeneralReportBtn) {
            printGeneralReportBtn.addEventListener("click", function () {
                if (!printArea) { return; }
                var totalSpent = expenses.reduce(function (acc, curr) { return acc + curr.amount; }, 0);
                var remaining = totalBudget - totalSpent;
                var dateStr = new Date().toLocaleDateString("es-GT") + " " + new Date().toLocaleTimeString("es-GT", {hour: '2-digit', minute:'2-digit'});
                var categories = Object.keys(catalog);

                var html = '<div class="print-header"><h1>Sabor Chapín & Go</h1><p>Reporte Financiero General</p><p>Fecha: ' + dateStr + '</p></div>';
                html += '<div class="print-summary"><div><strong>Presupuesto:</strong> Q' + totalBudget.toFixed(2) + '</div><div><strong>Total Gastado:</strong> Q' + totalSpent.toFixed(2) + '</div><div><strong>Disponible:</strong> Q' + remaining.toFixed(2) + '</div></div>';

                categories.forEach(function (cat) {
                    var catExpenses = expenses.filter(function (e) { return e.category === cat; });
                    var catTotal = catExpenses.reduce(function (acc, curr) { return acc + curr.amount; }, 0);

                    if (catExpenses.length > 0) {
                        html += '<div class="print-section"><h3>📂 Categoría: ' + cat + ' (Subtotal: Q' + catTotal.toFixed(2) + ')</h3><table class="print-table"><thead><tr><th>Insumo / Producto</th><th style="text-align:right;">Monto (Q)</th></tr></thead><tbody>';
                        catExpenses.forEach(function (exp) {
                            html += '<tr><td>' + exp.item + '</td><td class="amount">Q' + exp.amount.toFixed(2) + '</td></tr>';
                        });
                        html += '</tbody></table></div>';
                    }
                });

                printArea.innerHTML = html;
                window.print();
            });
        }
    });
})();