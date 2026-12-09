(function () {
    "use strict";

    var CORRECT_PIN = "1992";

    // -------------------------------------------------------------
    // CONFIGURACIÓN DE FIREBASE REALTIME DATABASE
    // -------------------------------------------------------------
    var firebaseConfig = {
        databaseURL: "https://delicioso-y-nutritivo-default-rtdb.firebaseio.com"
    };

    var db = null;
    var DB_ROOT = "control_costos";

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
        "Verduras": ["Tomate", "Cebolla", "Chile pimiento", "Repollo", "Lechuga", "Plátano", "Aguacate (para guacamol)", "Perejil", "Cilantro"],
        "Panadería": ["Pan francés", "Pan baguette", "Pan para hot dog / shuco", "Pan sándwich"],
        "CajaChica": ["Gasolina / Transporte", "Gas propano", "Empaques Extra", "Varios"]
    };

    var catalog = JSON.parse(JSON.stringify(defaultCatalog));
    var currentCategory = "Desechables";
    var totalBudget = 3000.00;
    var expenses = [];
    var mermas = [];
    var archivedDays = [];
    var dailySales = { cash: 0, pos: 0, reinvestPct: 20 };
    var currentSelectedDay = null;

    // Carga inicial desde localStorage mientras conecta Firebase
    try {
        var savedCatalog = localStorage.getItem("dn_catalog_v2");
        if (savedCatalog) { catalog = JSON.parse(savedCatalog); }
    } catch (err) {}

    try {
        var savedBudget = localStorage.getItem("dn_budget_v2");
        if (savedBudget) { totalBudget = parseFloat(savedBudget) || 3000.00; }
    } catch (err) {}

    try {
        var savedExpenses = localStorage.getItem("dn_expenses_v2");
        if (savedExpenses) { expenses = JSON.parse(savedExpenses) || []; }
    } catch (err) {}

    try {
        var savedMermas = localStorage.getItem("dn_mermas_v2");
        if (savedMermas) { mermas = JSON.parse(savedMermas) || []; }
    } catch (err) {}

    try {
        var savedArchives = localStorage.getItem("dn_archived_days_v2");
        if (savedArchives) { archivedDays = JSON.parse(savedArchives) || []; }
    } catch (err) {}

    try {
        var savedSales = localStorage.getItem("dn_daily_sales_v2");
        if (savedSales) { dailySales = Object.assign(dailySales, JSON.parse(savedSales)); }
    } catch (err) {}

    function normalizeArray(val) {
        if (!val) return [];
        if (Array.isArray(val)) return val.filter(Boolean);
        if (typeof val === "object") return Object.values(val).filter(Boolean);
        return [];
    }

    function formatQ(num) {
        return "Q" + Number(num || 0).toFixed(2);
    }

    document.addEventListener("DOMContentLoaded", function () {
        var loginScreen = document.getElementById("loginScreen");
        var appContent = document.getElementById("appContent");
        var pinInput = document.getElementById("pinInput");
        var loginBtn = document.getElementById("loginBtn");
        var loginError = document.getElementById("loginError");
        var logoutBtn = document.getElementById("logoutBtn");
        var syncStatusBadge = document.getElementById("syncStatusBadge");

        var voiceBtn = document.getElementById("voiceBtn");
        var voiceStatus = document.getElementById("voiceStatus");

        var quickCatalogTitle = document.getElementById("quickCatalogTitle");
        var quickCatalogList = document.getElementById("quickCatalogList");
        var toggleCatalogBtn = document.getElementById("toggleCatalogBtn");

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
        var categorySummaryPills = document.getElementById("categorySummaryPills");
        var moduleExpenseGrid = document.getElementById("moduleExpenseGrid");
        var clearExpensesBtn = document.getElementById("clearExpensesBtn");
        var archiveDayBtn = document.getElementById("archiveDayBtn");

        // Ventas y utilidad
        var cashSalesInput = document.getElementById("cashSalesInput");
        var posSalesInput = document.getElementById("posSalesInput");
        var reinvestPctInput = document.getElementById("reinvestPctInput");
        var totalSalesDisplay = document.getElementById("totalSalesDisplay");
        var totalOutflowDisplay = document.getElementById("totalOutflowDisplay");
        var netProfitDisplay = document.getElementById("netProfitDisplay");
        var reinvestAmountDisplay = document.getElementById("reinvestAmountDisplay");
        var freeProfitDisplay = document.getElementById("freeProfitDisplay");

        // Botones PDF
        var downloadModulePdfBtn = document.getElementById("downloadModulePdfBtn");
        var downloadGeneralPdfBtn = document.getElementById("downloadGeneralPdfBtn");

        // Pestañas
        var tabCostosBtn = document.getElementById("tabCostosBtn");
        var tabEscandalloBtn = document.getElementById("tabEscandalloBtn");
        var tabMermasBtn = document.getElementById("tabMermasBtn");
        var tabArchivosBtn = document.getElementById("tabArchivosBtn");

        var costosSection = document.getElementById("costosSection");
        var escandalloSection = document.getElementById("escandalloSection");
        var mermasSection = document.getElementById("mermasSection");
        var archivosSection = document.getElementById("archivosSection");

        // Modal
        var dayDetailModal = document.getElementById("dayDetailModal");
        var modalDayTitle = document.getElementById("modalDayTitle");
        var modalDaySubtitle = document.getElementById("modalDaySubtitle");
        var modalDayFinancials = document.getElementById("modalDayFinancials");
        var modalDayItems = document.getElementById("modalDayItems");
        var modalCloseBtn = document.getElementById("modalCloseBtn");
        var modalPrintPdfBtn = document.getElementById("modalPrintPdfBtn");

        // -------------------------------------------------------------
        // CONEXIÓN EN VIVO CON FIREBASE
        // -------------------------------------------------------------
        try {
            if (window.firebase) {
                if (!firebase.apps.length) {
                    firebase.initializeApp(firebaseConfig);
                }
                db = firebase.database();

                db.ref(".info/connected").on("value", function (snap) {
                    if (syncStatusBadge) {
                        if (snap.val() === true) {
                            syncStatusBadge.textContent = "☁️ Sincronizado en la Nube";
                            syncStatusBadge.style.background = "linear-gradient(90deg, #10b981, #3b82f6)";
                        } else {
                            syncStatusBadge.textContent = "⚠️ Sin conexión (Guardado local)";
                            syncStatusBadge.style.background = "#f59e0b";
                        }
                    }
                });

                db.ref(DB_ROOT + "/expenses").on("value", function (snapshot) {
                    if (snapshot.exists()) {
                        expenses = normalizeArray(snapshot.val());
                        localStorage.setItem("dn_expenses_v2", JSON.stringify(expenses));
                        updateUI();
                    } else if (expenses.length > 0) {
                        db.ref(DB_ROOT + "/expenses").set(expenses);
                    }
                });

                db.ref(DB_ROOT + "/archivedDays").on("value", function (snapshot) {
                    if (snapshot.exists()) {
                        archivedDays = normalizeArray(snapshot.val());
                        localStorage.setItem("dn_archived_days_v2", JSON.stringify(archivedDays));
                        renderArchivedDays();
                    } else if (archivedDays.length > 0) {
                        db.ref(DB_ROOT + "/archivedDays").set(archivedDays);
                    }
                });

                db.ref(DB_ROOT + "/budget").on("value", function (snapshot) {
                    if (snapshot.exists()) {
                        var val = parseFloat(snapshot.val());
                        if (!isNaN(val)) {
                            totalBudget = val;
                            localStorage.setItem("dn_budget_v2", String(totalBudget));
                            if (budgetInput) budgetInput.value = String(totalBudget);
                            updateUI();
                        }
                    } else {
                        db.ref(DB_ROOT + "/budget").set(totalBudget);
                    }
                });

                db.ref(DB_ROOT + "/catalog").on("value", function (snapshot) {
                    if (snapshot.exists() && typeof snapshot.val() === "object") {
                        catalog = snapshot.val();
                        localStorage.setItem("dn_catalog_v2", JSON.stringify(catalog));
                        loadModule(currentCategory);
                    } else {
                        db.ref(DB_ROOT + "/catalog").set(catalog);
                    }
                });

                db.ref(DB_ROOT + "/mermas").on("value", function (snapshot) {
                    if (snapshot.exists()) {
                        mermas = normalizeArray(snapshot.val());
                        localStorage.setItem("dn_mermas_v2", JSON.stringify(mermas));
                        updateUI();
                    } else if (mermas.length > 0) {
                        db.ref(DB_ROOT + "/mermas").set(mermas);
                    }
                });

                db.ref(DB_ROOT + "/dailySales").on("value", function (snapshot) {
                    if (snapshot.exists() && typeof snapshot.val() === "object") {
                        dailySales = Object.assign({ cash: 0, pos: 0, reinvestPct: 20 }, snapshot.val());
                        localStorage.setItem("dn_daily_sales_v2", JSON.stringify(dailySales));
                        syncSalesInputsFromState();
                        updateUI();
                    }
                });
            }
        } catch (e) {
            console.error("Error iniciando Firebase:", e);
        }

        function syncToFirebase(node, data) {
            if (db) {
                db.ref(DB_ROOT + "/" + node).set(data).catch(function (err) {
                    console.error("Error guardando (" + node + "):", err);
                });
            }
        }

        // -------------------------------------------------------------
        // GENERADOR DE PDF PROFESIONAL CLASIFICADO POR ÁREAS (jsPDF)
        // -------------------------------------------------------------
        function generateClassifiedPDF(options) {
            if (!window.jspdf || !window.jspdf.jsPDF) {
                alert("Cargando generador de PDF, intenta de nuevo en 2 segundos.");
                return;
            }

            var jsPDF = window.jspdf.jsPDF;
            var doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" });

            var title = options.title || "Reporte de Gastos y Rentabilidad";
            var dateStr = options.dateStr || (new Date().toLocaleDateString("es-GT") + " " + new Date().toLocaleTimeString("es-GT", { hour: "2-digit", minute: "2-digit" }));
            var itemsList = options.expensesList || [];
            var mermasList = options.mermasList || [];
            var salesObj = options.sales || null;
            var budgetVal = options.budget !== undefined ? options.budget : totalBudget;

            // Encabezado Ejecutivo
            doc.setFillColor(16, 185, 129);
            doc.rect(0, 0, 216, 26, "F");

            doc.setTextColor(11, 15, 25);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(17);
            doc.text("DELICIOSO Y NUTRITIVO", 14, 12);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(10);
            doc.text(title + "  |  Fecha: " + dateStr, 14, 20);

            var currentY = 34;

            // Cálculos financieros
            var totalGastos = itemsList.reduce(function (acc, cur) { return acc + Number(cur.amount || 0); }, 0);
            var totalMermas = mermasList.reduce(function (acc, cur) { return acc + Number(cur.amount || 0); }, 0);
            var totalEgresos = totalGastos + totalMermas;

            // Resumen de Ventas y Utilidad (si aplica)
            if (salesObj && (Number(salesObj.cash) > 0 || Number(salesObj.pos) > 0)) {
                var ventaTotal = Number(salesObj.cash || 0) + Number(salesObj.pos || 0);
                var utilidadNeta = ventaTotal - totalEgresos;
                var pct = Number(salesObj.reinvestPct || 20);
                var ahorroReinv = utilidadNeta > 0 ? utilidadNeta * (pct / 100) : 0;
                var libre = utilidadNeta - ahorroReinv;

                doc.autoTable({
                    startY: currentY,
                    head: [["Venta Efectivo", "Tarjeta / POS", "Venta Total", "Gastos + Mermas", "Utilidad Neta", "Reinversión (" + pct + "%)", "Ganancia Libre"]],
                    body: [[
                        formatQ(salesObj.cash),
                        formatQ(salesObj.pos),
                        formatQ(ventaTotal),
                        formatQ(totalEgresos),
                        formatQ(utilidadNeta),
                        formatQ(ahorroReinv),
                        formatQ(libre)
                    ]],
                    theme: "grid",
                    headStyles: { fillColor: [22, 31, 50], textColor: [255, 255, 255], fontSize: 8, halign: "center" },
                    bodyStyles: { fontSize: 8.5, fontStyle: "bold", halign: "center" }
                });
                currentY = doc.lastAutoTable.finalY + 8;
            } else {
                var disponible = budgetVal - totalGastos;
                doc.autoTable({
                    startY: currentY,
                    head: [["Presupuesto Base", "Total Gastado en Compras", "Disponible Restante", "Total Compras"]],
                    body: [[
                        formatQ(budgetVal),
                        formatQ(totalGastos),
                        formatQ(disponible),
                        String(itemsList.length)
                    ]],
                    theme: "grid",
                    headStyles: { fillColor: [22, 31, 50], textColor: [255, 255, 255], fontSize: 9, halign: "center" },
                    bodyStyles: { fontSize: 9.5, fontStyle: "bold", halign: "center" }
                });
                currentY = doc.lastAutoTable.finalY + 8;
            }

            // Agrupar gastos por categoría / área
            var grouped = {};
            itemsList.forEach(function (exp) {
                var cat = exp.category || "General";
                if (!grouped[cat]) grouped[cat] = [];
                grouped[cat].push(exp);
            });

            var catKeys = Object.keys(grouped);

            if (catKeys.length === 0) {
                doc.setTextColor(100, 116, 139);
                doc.setFontSize(11);
                doc.text("No hay compras registradas en este reporte.", 14, currentY + 6);
            } else {
                // Cuadro resumen por área
                var summaryRows = catKeys.map(function (cat) {
                    var sub = grouped[cat].reduce(function (a, b) { return a + Number(b.amount || 0); }, 0);
                    return [cat, grouped[cat].length + " compra(s)", formatQ(sub)];
                });
                summaryRows.push(["TOTAL COMPRAS", itemsList.length + " compra(s)", formatQ(totalGastos)]);

                doc.setTextColor(15, 23, 42);
                doc.setFont("helvetica", "bold");
                doc.setFontSize(11);
                doc.text("RESUMEN POR ÁREA / CATEGORÍA", 14, currentY);
                currentY += 3;

                doc.autoTable({
                    startY: currentY,
                    head: [["Área / Categoría", "Cantidad", "Subtotal (Q)"]],
                    body: summaryRows,
                    theme: "striped",
                    headStyles: { fillColor: [16, 185, 129], textColor: [0, 0, 0], fontSize: 9 },
                    columnStyles: { 2: { halign: "right", fontStyle: "bold" } },
                    didParseCell: function (data) {
                        if (data.row.index === summaryRows.length - 1) {
                            data.cell.styles.fontStyle = "bold";
                            data.cell.styles.fillColor = [226, 232, 240];
                        }
                    }
                });

                currentY = doc.lastAutoTable.finalY + 10;

                // Desglose detallado por cada área
                doc.setFont("helvetica", "bold");
                doc.setFontSize(11);
                doc.text("DESGLOSE DETALLADO POR ÁREA", 14, currentY);
                currentY += 4;

                catKeys.forEach(function (cat) {
                    var list = grouped[cat];
                    var sub = list.reduce(function (a, b) { return a + Number(b.amount || 0); }, 0);
                    var rows = list.map(function (exp) {
                        var hora = exp.date ? new Date(exp.date).toLocaleTimeString("es-GT", { hour: "2-digit", minute: "2-digit" }) : "-";
                        return [exp.item, hora, formatQ(exp.amount)];
                    });
                    rows.push(["Subtotal " + cat, "", formatQ(sub)]);

                    doc.autoTable({
                        startY: currentY,
                        head: [[cat.toUpperCase(), "Hora", "Monto (Q)"]],
                        body: rows,
                        theme: "grid",
                        headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 9 },
                        columnStyles: {
                            1: { halign: "center", cellWidth: 25 },
                            2: { halign: "right", cellWidth: 32, fontStyle: "bold" }
                        },
                        didParseCell: function (data) {
                            if (data.row.index === rows.length - 1) {
                                data.cell.styles.fontStyle = "bold";
                                data.cell.styles.fillColor = [241, 245, 249];
                            }
                        }
                    });
                    currentY = doc.lastAutoTable.finalY + 6;
                });
            }

            // Sección de Mermas si existen
            if (mermasList.length > 0) {
                var mermaRows = mermasList.map(function (m) {
                    return [m.item, m.date || "-", formatQ(m.amount)];
                });
                mermaRows.push(["Total Mermas", "", formatQ(totalMermas)]);

                doc.autoTable({
                    startY: currentY,
                    head: [["MERMAS Y DESPERDICIOS", "Fecha", "Pérdida (Q)"]],
                    body: mermaRows,
                    theme: "grid",
                    headStyles: { fillColor: [220, 38, 38], textColor: [255, 255, 255], fontSize: 9 },
                    columnStyles: { 2: { halign: "right", fontStyle: "bold" } }
                });
            }

            var safeFilename = (options.filename || "Reporte_Delicioso_y_Nutritivo") + ".pdf";
            doc.save(safeFilename);
            showToast("📄 PDF descargado: " + safeFilename);
        }

        // -------------------------------------------------------------
        // NAVEGACIÓN DE PESTAÑAS
        // -------------------------------------------------------------
        function showToolTab(activeBtn, activeSec) {
            [tabCostosBtn, tabEscandalloBtn, tabMermasBtn, tabArchivosBtn].forEach(function (b) { if (b) b.classList.remove("active"); });
            [costosSection, escandalloSection, mermasSection, archivosSection].forEach(function (s) { if (s) s.classList.add("hidden"); });
            if (activeBtn) activeBtn.classList.add("active");
            if (activeSec) activeSec.classList.remove("hidden");
        }

        if (tabCostosBtn) tabCostosBtn.addEventListener("click", function () { showToolTab(tabCostosBtn, costosSection); });
        if (tabEscandalloBtn) tabEscandalloBtn.addEventListener("click", function () { showToolTab(tabEscandalloBtn, escandalloSection); });
        if (tabMermasBtn) tabMermasBtn.addEventListener("click", function () { showToolTab(tabMermasBtn, mermasSection); renderMermas(); });
        if (tabArchivosBtn) tabArchivosBtn.addEventListener("click", function () { showToolTab(tabArchivosBtn, archivosSection); renderArchivedDays(); });

        function showToast(msg) {
            var toast = document.getElementById("toastNotification");
            if (toast) {
                toast.textContent = msg;
                toast.classList.remove("hidden");
                setTimeout(function () { toast.classList.add("hidden"); }, 2200);
            }
        }

        // -------------------------------------------------------------
        // LOGIN / PIN
        // -------------------------------------------------------------
        function checkPin() {
            if (pinInput && pinInput.value === CORRECT_PIN) {
                if (loginScreen) { loginScreen.classList.add("hidden"); }
                if (appContent) { appContent.classList.remove("hidden"); }
                if (loginError) { loginError.textContent = ""; }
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

        // -------------------------------------------------------------
        // VENTAS DEL TURNO EN VIVO
        // -------------------------------------------------------------
        function syncSalesInputsFromState() {
            if (cashSalesInput && document.activeElement !== cashSalesInput) {
                cashSalesInput.value = dailySales.cash ? String(dailySales.cash) : "";
            }
            if (posSalesInput && document.activeElement !== posSalesInput) {
                posSalesInput.value = dailySales.pos ? String(dailySales.pos) : "";
            }
            if (reinvestPctInput && document.activeElement !== reinvestPctInput) {
                reinvestPctInput.value = String(dailySales.reinvestPct !== undefined ? dailySales.reinvestPct : 20);
            }
        }

        function handleSalesChange() {
            dailySales.cash = parseFloat(cashSalesInput ? cashSalesInput.value : 0) || 0;
            dailySales.pos = parseFloat(posSalesInput ? posSalesInput.value : 0) || 0;
            dailySales.reinvestPct = parseFloat(reinvestPctInput ? reinvestPctInput.value : 20);
            if (isNaN(dailySales.reinvestPct)) dailySales.reinvestPct = 20;

            localStorage.setItem("dn_daily_sales_v2", JSON.stringify(dailySales));
            syncToFirebase("dailySales", dailySales);
            updateUI();
        }

        if (cashSalesInput) cashSalesInput.addEventListener("input", handleSalesChange);
        if (posSalesInput) posSalesInput.addEventListener("input", handleSalesChange);
        if (reinvestPctInput) reinvestPctInput.addEventListener("input", handleSalesChange);

        // -------------------------------------------------------------
        // VOZ
        // -------------------------------------------------------------
        if (voiceBtn) {
            var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (SpeechRecognition) {
                var recognition = new SpeechRecognition();
                recognition.lang = "es-GT";

                voiceBtn.addEventListener("click", function () {
                    recognition.start();
                    if (voiceStatus) { voiceStatus.textContent = "🎙️ Escuchando... Dicta tu compra."; }
                });

                recognition.onresult = function (event) {
                    var transcript = event.results[0][0].transcript;
                    if (voiceStatus) { voiceStatus.textContent = 'Procesado: "' + transcript + '"'; }
                    processVoiceInput(transcript);
                };

                recognition.onerror = function () {
                    if (voiceStatus) { voiceStatus.textContent = "No se pudo escuchar el micrófono."; }
                };
            } else {
                if (voiceStatus) { voiceStatus.textContent = "Dictado por voz no disponible en este navegador."; }
            }
        }

        function processVoiceInput(text) {
            var lower = text.toLowerCase();
            var numbers = lower.match(/\d+(\.\d+)?/g);
            var amount = numbers ? parseFloat(numbers[numbers.length - 1]) : null;

            if (amount && moduleAmount) { moduleAmount.value = String(amount); }
            if (moduleItemInput) { moduleItemInput.value = text; }
        }

        // -------------------------------------------------------------
        // INICIALIZACIÓN Y CATÁLOGO RÁPIDO
        // -------------------------------------------------------------
        function initApp() {
            if (budgetInput) { budgetInput.value = String(totalBudget); }
            syncSalesInputsFromState();
            setupNavigation();
            loadModule(currentCategory);
            updateUI();
        }

        if (toggleCatalogBtn && quickCatalogList) {
            toggleCatalogBtn.addEventListener("click", function () {
                var isHidden = quickCatalogList.classList.toggle("hidden");
                toggleCatalogBtn.textContent = isHidden ? "Ver lista" : "Ocultar lista";
            });
        }

        function setupNavigation() {
            var navButtons = document.querySelectorAll(".nav-btn");
            navButtons.forEach(function (btn) {
                btn.onclick = function () {
                    navButtons.forEach(function (b) { b.classList.remove("active"); });
                    btn.classList.add("active");
                    var cat = btn.getAttribute("data-cat");
                    if (cat) {
                        currentCategory = cat;
                        loadModule(currentCategory);
                    }
                };
            });
        }

        function loadModule(category) {
            if (quickCatalogTitle) { quickCatalogTitle.textContent = "📋 Insumos de " + category; }
            if (currentModuleTitle) { currentModuleTitle.textContent = "✍️ Registro Rápido en " + category; }
            if (moduleHistoryTitle) { moduleHistoryTitle.textContent = "Compras de Hoy en " + category; }
            if (downloadModulePdfBtn) { downloadModulePdfBtn.textContent = "📄 PDF de " + category; }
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
                        <input type="number" id="${qtyId}" inputmode="decimal" placeholder="Cant." value="1" min="0.1" step="0.1" style="width:58px; text-align:center;">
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
                        <input type="number" id="${priceId}" inputmode="decimal" placeholder="0.00" step="0.01" style="width:80px; text-align:center;">
                        <button class="btn-quick-add btn-effect" type="button">+ Agregar</button>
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
                        localStorage.setItem("dn_expenses_v2", JSON.stringify(expenses));
                        syncToFirebase("expenses", expenses);

                        priceInput.value = "";
                        qtyInput.value = "1";
                        unitInput.selectedIndex = 0;

                        showToast("✅ Agregado: " + fullDescription);
                        updateUI();
                    } else {
                        alert("Ingresa el monto en quetzales para " + itemName);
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
                        localStorage.setItem("dn_catalog_v2", JSON.stringify(catalog));
                        syncToFirebase("catalog", catalog);
                        showToast('✅ "' + name + '" guardado');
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
                    localStorage.setItem("dn_expenses_v2", JSON.stringify(expenses));
                    syncToFirebase("expenses", expenses);
                    moduleItemInput.value = "";
                    moduleAmount.value = "";
                    showToast("✅ Compra registrada");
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
                    localStorage.setItem("dn_budget_v2", String(totalBudget));
                    syncToFirebase("budget", totalBudget);
                    showToast("✅ Presupuesto actualizado a " + formatQ(totalBudget));
                    updateUI();
                }
            });
        }

        if (clearExpensesBtn) {
            clearExpensesBtn.addEventListener("click", function () {
                var userPin = prompt("🔒 Ingresa la clave 1992 para reiniciar los gastos de hoy:");
                if (userPin === CORRECT_PIN) {
                    if (confirm("¿Confirmas borrar los gastos activos de hoy?")) {
                        expenses = [];
                        localStorage.setItem("dn_expenses_v2", JSON.stringify([]));
                        syncToFirebase("expenses", []);
                        updateUI();
                        showToast("Gastos reiniciados");
                    }
                } else if (userPin !== null) {
                    alert("❌ Clave incorrecta.");
                }
            });
        }

        // -------------------------------------------------------------
        // ARCHIVAR DÍA (GUARDA GASTOS + VENTAS + UTILIDAD + MERMAS)
        // -------------------------------------------------------------
        if (archiveDayBtn) {
            archiveDayBtn.addEventListener("click", function () {
                if (expenses.length === 0 && Number(dailySales.cash) === 0 && Number(dailySales.pos) === 0) {
                    alert("No hay compras ni ventas registradas hoy para archivar.");
                    return;
                }
                var todayStr = new Date().toLocaleDateString("es-GT");
                var totalSpentDay = expenses.reduce(function (acc, curr) { return acc + Number(curr.amount || 0); }, 0);
                var totalMermasDay = mermas.reduce(function (acc, curr) { return acc + Number(curr.amount || 0); }, 0);
                var ventaTotal = Number(dailySales.cash || 0) + Number(dailySales.pos || 0);
                var utilidadNeta = ventaTotal - (totalSpentDay + totalMermasDay);

                archivedDays.unshift({
                    id: Date.now(),
                    dateStr: todayStr,
                    total: totalSpentDay,
                    totalMermas: totalMermasDay,
                    netProfit: utilidadNeta,
                    sales: JSON.parse(JSON.stringify(dailySales)),
                    itemsCount: expenses.length,
                    expensesList: JSON.parse(JSON.stringify(expenses)),
                    mermasList: JSON.parse(JSON.stringify(mermas))
                });

                localStorage.setItem("dn_archived_days_v2", JSON.stringify(archivedDays));
                syncToFirebase("archivedDays", archivedDays);
                
                // Limpiar turno actual
                expenses = [];
                mermas = [];
                dailySales = { cash: 0, pos: 0, reinvestPct: dailySales.reinvestPct || 20 };

                localStorage.setItem("dn_expenses_v2", JSON.stringify([]));
                localStorage.setItem("dn_mermas_v2", JSON.stringify([]));
                localStorage.setItem("dn_daily_sales_v2", JSON.stringify(dailySales));

                syncToFirebase("expenses", []);
                syncToFirebase("mermas", []);
                syncToFirebase("dailySales", dailySales);

                syncSalesInputsFromState();
                updateUI();
                showToast("📦 Cierre del día archivado en la nube");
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
                var ventaDay = day.sales ? (Number(day.sales.cash || 0) + Number(day.sales.pos || 0)) : 0;
                var card = document.createElement("div");
                card.className = "archived-day-card";
                card.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                        <strong>📅 ${day.dateStr}</strong>
                        <span style="color:var(--danger); font-weight:bold;">Gastos: ${formatQ(day.total)}</span>
                    </div>
                    <p style="font-size:0.82rem; color:var(--text-secondary);">
                        ${day.itemsCount} compras registradas
                        ${ventaDay > 0 ? " • Venta: " + formatQ(ventaDay) + " • Utilidad: " + formatQ(day.netProfit) : ""}
                    </p>
                    <div class="day-card-actions">
                        <button class="btn-sm-view btn-effect" type="button">👁️ Ver Desglose</button>
                        <button class="btn-sm-pdf btn-effect" type="button">📄 Descargar PDF</button>
                        <button class="btn-sm-delete btn-effect" type="button">🗑️</button>
                    </div>
                `;

                card.querySelector(".btn-sm-view").addEventListener("click", function () {
                    openDayDetailModal(day);
                });

                card.querySelector(".btn-sm-pdf").addEventListener("click", function () {
                    generateClassifiedPDF({
                        title: "Cierre Diario Clasificado",
                        dateStr: day.dateStr,
                        expensesList: normalizeArray(day.expensesList),
                        mermasList: normalizeArray(day.mermasList),
                        sales: day.sales || null,
                        filename: "Cierre_" + day.dateStr.replace(/\//g, "-")
                    });
                });

                card.querySelector(".btn-sm-delete").addEventListener("click", function () {
                    var pin = prompt("🔒 PROTECCIÓN:\nIngresa la clave 1992 para eliminar este día archivado:");
                    if (pin === CORRECT_PIN) {
                        if (confirm("¿Estás seguro de eliminar el registro del " + day.dateStr + "?")) {
                            archivedDays.splice(index, 1);
                            localStorage.setItem("dn_archived_days_v2", JSON.stringify(archivedDays));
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
            if (modalDayTitle) modalDayTitle.textContent = "📅 Desglose del " + day.dateStr;
            if (modalDaySubtitle) modalDaySubtitle.textContent = day.itemsCount + " compras | Total Gastado: " + formatQ(day.total);
            
            if (modalDayFinancials) {
                var ventaDay = day.sales ? (Number(day.sales.cash || 0) + Number(day.sales.pos || 0)) : 0;
                if (ventaDay > 0) {
                    modalDayFinancials.classList.remove("hidden");
                    modalDayFinancials.innerHTML =
                        "<span><b>Venta:</b> " + formatQ(ventaDay) + "</span>" +
                        "<span><b>Gastos:</b> " + formatQ(day.total) + "</span>" +
                        "<span style='color:var(--accent);'><b>Utilidad:</b> " + formatQ(day.netProfit) + "</span>";
                } else {
                    modalDayFinancials.classList.add("hidden");
                }
            }

            if (modalDayItems) {
                modalDayItems.innerHTML = "";
                var list = normalizeArray(day.expensesList);
                var grouped = {};
                list.forEach(function (exp) {
                    var cat = exp.category || "General";
                    if (!grouped[cat]) grouped[cat] = [];
                    grouped[cat].push(exp);
                });

                Object.keys(grouped).forEach(function (cat) {
                    var sub = grouped[cat].reduce(function (a, b) { return a + Number(b.amount || 0); }, 0);
                    var header = document.createElement("div");
                    header.className = "modal-cat-header";
                    header.textContent = cat + " — Subtotal: " + formatQ(sub);
                    modalDayItems.appendChild(header);

                    grouped[cat].forEach(function (exp) {
                        var row = document.createElement("div");
                        row.className = "modal-item-row";
                        row.innerHTML = "<span>" + exp.item + "</span><strong>" + formatQ(exp.amount) + "</strong>";
                        modalDayItems.appendChild(row);
                    });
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
                if (!currentSelectedDay) return;
                generateClassifiedPDF({
                    title: "Cierre Diario Clasificado",
                    dateStr: currentSelectedDay.dateStr,
                    expensesList: normalizeArray(currentSelectedDay.expensesList),
                    mermasList: normalizeArray(currentSelectedDay.mermasList),
                    sales: currentSelectedDay.sales || null,
                    filename: "Cierre_" + currentSelectedDay.dateStr.replace(/\//g, "-")
                });
            });
        }

        // -------------------------------------------------------------
        // BOTONES PDF DEL DÍA ACTUAL
        // -------------------------------------------------------------
        if (downloadModulePdfBtn) {
            downloadModulePdfBtn.addEventListener("click", function () {
                var moduleExpenses = expenses.filter(function (e) { return e.category === currentCategory; });
                generateClassifiedPDF({
                    title: "Reporte de Compras - " + currentCategory,
                    expensesList: moduleExpenses,
                    mermasList: [],
                    sales: null,
                    filename: "Gastos_" + currentCategory + "_" + new Date().toLocaleDateString("es-GT").replace(/\//g, "-")
                });
            });
        }

        if (downloadGeneralPdfBtn) {
            downloadGeneralPdfBtn.addEventListener("click", function () {
                generateClassifiedPDF({
                    title: "Reporte General Clasificado por Áreas",
                    expensesList: expenses,
                    mermasList: mermas,
                    sales: dailySales,
                    filename: "Reporte_General_" + new Date().toLocaleDateString("es-GT").replace(/\//g, "-")
                });
            });
        }

        // -------------------------------------------------------------
        // CALCULADORA DE COSTO POR PLATILLO
        // -------------------------------------------------------------
        var calcEscandalloBtn = document.getElementById("calcEscandalloBtn");
        if (calcEscandalloBtn) {
            calcEscandalloBtn.addEventListener("click", function () {
                var cost = parseFloat(document.getElementById("escCost").value) || 0;
                var price = parseFloat(document.getElementById("escPrice").value) || 0;
                var profit = price - cost;
                var margin = price > 0 ? ((profit / price) * 100).toFixed(1) : 0;

                var escResult = document.getElementById("escResult");
                var escProfit = document.getElementById("escProfit");
                var escMargin = document.getElementById("escMargin");

                if (escProfit) escProfit.textContent = formatQ(profit);
                if (escMargin) escMargin.textContent = margin + "%";
                if (escResult) escResult.classList.remove("hidden");
            });
        }

        // -------------------------------------------------------------
        // MERMAS
        // -------------------------------------------------------------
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
                    localStorage.setItem("dn_mermas_v2", JSON.stringify(mermas));
                    syncToFirebase("mermas", mermas);
                    document.getElementById("mermaItem").value = "";
                    document.getElementById("mermaAmount").value = "";
                    updateUI();
                    showToast("📉 Merma registrada");
                }
            });
        }

        function renderMermas() {
            var grid = document.getElementById("mermaListGrid");
            if (!grid) return;
            grid.innerHTML = "";
            if (mermas.length === 0) {
                grid.innerHTML = '<p style="color:var(--text-secondary); font-size:0.85rem; grid-column: 1 / -1;">No hay mermas registradas hoy.</p>';
                return;
            }
            mermas.forEach(function (m) {
                var card = document.createElement("div");
                card.className = "item-card-box";
                card.innerHTML =
                    '<div class="item-card-top"><h4>' + m.item + '</h4><button class="btn-del-item" type="button" title="Eliminar">✕</button></div>' +
                    '<span>' + m.date + '</span>' +
                    '<div class="price-tag">-' + formatQ(m.amount) + '</div>';

                card.querySelector(".btn-del-item").addEventListener("click", function () {
                    mermas = mermas.filter(function (x) { return x.id !== m.id; });
                    localStorage.setItem("dn_mermas_v2", JSON.stringify(mermas));
                    syncToFirebase("mermas", mermas);
                    updateUI();
                    showToast("Merma eliminada");
                });

                grid.appendChild(card);
            });
        }

        // -------------------------------------------------------------
        // ACTUALIZACIÓN GLOBAL DE PANTALLA
        // -------------------------------------------------------------
        function updateUI() {
            var totalSpent = expenses.reduce(function (acc, curr) { return acc + Number(curr.amount || 0); }, 0);
            var totalMermas = mermas.reduce(function (acc, curr) { return acc + Number(curr.amount || 0); }, 0);
            var remaining = totalBudget - totalSpent;

            if (totalSpentEl) { totalSpentEl.textContent = formatQ(totalSpent); }
            if (remainingBudgetEl) {
                remainingBudgetEl.textContent = formatQ(remaining);
                remainingBudgetEl.style.color = remaining < 0 ? "#ef4444" : "#10b981";
            }

            // Actualizar píldoras resumen por categoría
            if (categorySummaryPills) {
                categorySummaryPills.innerHTML = "";
                var totalsByCat = {};
                expenses.forEach(function (e) {
                    var c = e.category || "Otros";
                    totalsByCat[c] = (totalsByCat[c] || 0) + Number(e.amount || 0);
                });
                Object.keys(totalsByCat).forEach(function (c) {
                    var pill = document.createElement("span");
                    pill.className = "cat-pill";
                    pill.innerHTML = c + ": <b>" + formatQ(totalsByCat[c]) + "</b>";
                    categorySummaryPills.appendChild(pill);
                });
            }

            // Actualizar Ventas y Rentabilidad del Turno
            var ventaTotal = Number(dailySales.cash || 0) + Number(dailySales.pos || 0);
            var egresosTotales = totalSpent + totalMermas;
            var utilidadNeta = ventaTotal - egresosTotales;
            var pct = Number(dailySales.reinvestPct !== undefined ? dailySales.reinvestPct : 20);
            var ahorroReinv = utilidadNeta > 0 ? utilidadNeta * (pct / 100) : 0;
            var libre = utilidadNeta - ahorroReinv;

            if (totalSalesDisplay) totalSalesDisplay.textContent = formatQ(ventaTotal);
            if (totalOutflowDisplay) totalOutflowDisplay.textContent = formatQ(egresosTotales);
            if (netProfitDisplay) {
                netProfitDisplay.textContent = formatQ(utilidadNeta);
                netProfitDisplay.style.color = utilidadNeta < 0 ? "#ef4444" : "#10b981";
            }
            if (reinvestAmountDisplay) reinvestAmountDisplay.textContent = formatQ(ahorroReinv);
            if (freeProfitDisplay) {
                freeProfitDisplay.textContent = formatQ(libre);
                freeProfitDisplay.style.color = libre < 0 ? "#ef4444" : "#10b981";
            }

            renderModuleExpenses();
            renderMermas();
        }

        function renderModuleExpenses() {
            if (!moduleExpenseGrid) { return; }
            moduleExpenseGrid.innerHTML = "";
            var filtered = expenses.filter(function (e) { return e.category === currentCategory; });

            if (filtered.length === 0) {
                moduleExpenseGrid.innerHTML = '<p style="color:var(--text-secondary); font-size:0.85rem; padding:10px 0; grid-column: 1 / -1;">No hay compras registradas en ' + currentCategory + '.</p>';
                return;
            }

            filtered.forEach(function (exp) {
                var card = document.createElement("div");
                card.className = "item-card-box";
                var dateFormatted = exp.date ? new Date(exp.date).toLocaleTimeString("es-GT", { hour: "2-digit", minute: "2-digit" }) : "";
                
                card.innerHTML =
                    '<div class="item-card-top"><h4>' + exp.item + '</h4><button class="btn-del-item" type="button" title="Borrar compra">✕</button></div>' +
                    '<span>' + exp.category + (dateFormatted ? ' • ' + dateFormatted : '') + '</span>' +
                    '<div class="price-tag">-' + formatQ(exp.amount) + '</div>';

                card.querySelector(".btn-del-item").addEventListener("click", function () {
                    expenses = expenses.filter(function (x) { return x.id !== exp.id; });
                    localStorage.setItem("dn_expenses_v2", JSON.stringify(expenses));
                    syncToFirebase("expenses", expenses);
                    updateUI();
                    showToast("Compra eliminada");
                });

                moduleExpenseGrid.appendChild(card);
            });
        }
    });
})();