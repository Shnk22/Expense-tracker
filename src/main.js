import "./style.css";

const API_URL =
  "https://script.google.com/macros/s/AKfycbwTsbUQEDFzAdsrItH5SBieB0uk4oXsvtji06z1jDXGrlqk2H5EoUuInybFCQR32TuC/exec";

// Robust Dropdown Options
const INV_TYPES = ["SIP", "Stocks", "FD", "Gold", "Chit Fund", "Other"];
const INC_SOURCES = ["Salary", "Freelance", "Gift", "Interest", "Other"];

document.addEventListener("DOMContentLoaded", () => {
  let currentFetchedData = [];
  const searchInput = document.getElementById("searchInput");
  const tableBody = document.getElementById("tableBody");
  const tabSelector = document.getElementById("tabSelector");
  const modal = document.getElementById("modal");
  const addBtn = document.getElementById("addBtn");
  const closeBtn = document.getElementById("closeBtn");
  const expenseForm = document.getElementById("expenseForm");
  const dateInput = document.getElementById("date");
  const exportBtn = document.getElementById("exportBtn");

  // Default Date logic
  const today = new Date().toISOString().split("T")[0];
  dateInput.setAttribute("max", today);
  dateInput.value = today;

  // Elements for Dashboard
  const netBalanceEl = document.getElementById("netBalance");
  const totalIncEl = document.getElementById("totalInc");
  const totalSpentEl = document.getElementById("totalSpent");
  const totalMedEl = document.getElementById("totalMed");
  const totalInvEl = document.getElementById("totalInv");

  // --- Toast Logic ---
  function showToast(message, type = "success") {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const toast = document.createElement("div");
    // Added 'warning' color for offline status
    const bgColor =
      type === "success"
        ? "bg-slate-900"
        : type === "warning"
          ? "bg-amber-600"
          : "bg-rose-600";

    toast.className = `${bgColor} text-white text-xs font-bold px-6 py-4 rounded-2xl shadow-2xl transition-all duration-500 transform translate-y-10 opacity-0 flex items-center justify-between z-[100] mb-2`;
    toast.innerHTML = `<span>${message}</span><button class="ml-4 opacity-50 hover:opacity-100">✕</button>`;
    container.appendChild(toast);

    setTimeout(() => toast.classList.remove("translate-y-10", "opacity-0"), 10);
    const removeToast = () => {
      toast.classList.add("opacity-0", "translate-y-2");
      setTimeout(() => toast.remove(), 500);
    };
    setTimeout(removeToast, 4000);
    toast.querySelector("button").onclick = removeToast;
  }

  // --- NEW: OFFLINE SYNC STRATEGY ---
  async function syncOfflineEntries() {
    if (!navigator.onLine) return;
    const pending = JSON.parse(localStorage.getItem("pendingEntries") || "[]");
    if (pending.length === 0) return;

    showToast(`Syncing ${pending.length} offline items...`, "warning");

    const remaining = [];
    for (const entry of pending) {
      try {
        await fetch(API_URL, {
          method: "POST",
          mode: "no-cors",
          body: JSON.stringify(entry),
        });
      } catch (err) {
        remaining.push(entry);
      }
    }

    localStorage.setItem("pendingEntries", JSON.stringify(remaining));
    if (remaining.length === 0) {
      showToast("Sync complete!");
      fetchAllData();
    }
  }

  // --- Modal Shape-Shifting ---
  if (addBtn) {
    addBtn.onclick = () => {
      const currentTab = tabSelector.value;
      const qtyWrapper = document.getElementById("quantityWrapper");
      const dynamicLabel = document.getElementById("dynamicLabel");
      const itemNameContainer = document.getElementById("itemNameContainer");

      itemNameContainer.innerHTML = `<input type="text" id="itemName" required class="w-full p-4 bg-slate-100/50 rounded-2xl border-none focus:ring-2 focus:ring-indigo-500 outline-none"/>`;
      const itemNameInput = document.getElementById("itemName");

      qtyWrapper.classList.add("hidden");

      if (currentTab === "Expenses") {
        dynamicLabel.innerText = "Category";
        itemNameInput.placeholder = "e.g. Food, Rent";
      } else if (currentTab === "Income") {
        dynamicLabel.innerText = "Source";
        itemNameContainer.innerHTML = `<select id="itemName" class="w-full p-4 bg-slate-100/50 rounded-2xl border-none focus:ring-2 focus:ring-indigo-500 outline-none">
          ${INC_SOURCES.map((s) => `<option value="${s}">${s}</option>`).join("")}</select>`;
      } else if (currentTab === "Medicines") {
        qtyWrapper.classList.remove("hidden");
        dynamicLabel.innerText = "Medicine Name";
        document.querySelector('label[for="quantity"]').innerText = "Quantity";
        itemNameInput.placeholder = "e.g. Paracetamol";
      } else if (currentTab === "Investments") {
        qtyWrapper.classList.remove("hidden");
        dynamicLabel.innerText = "Investment Type";
        document.querySelector('label[for="quantity"]').innerText = "Frequency";
        itemNameContainer.innerHTML = `<select id="itemName" class="w-full p-4 bg-slate-100/50 rounded-2xl border-none focus:ring-2 focus:ring-indigo-500 outline-none">
          ${INV_TYPES.map((t) => `<option value="${t}">${t}</option>`).join("")}</select>`;
      }
      modal.classList.remove("hidden");
    };
  }

  if (closeBtn)
    closeBtn.onclick = () => {
      modal.classList.add("hidden");
      expenseForm.reset();
      dateInput.value = today;
    };

  // --- SAVE DATA (With Offline Fallback) ---
  expenseForm.onsubmit = async (e) => {
    e.preventDefault();
    const submitBtn = expenseForm.querySelector('button[type="submit"]');
    const originalContent = submitBtn.innerHTML;
    const currentTab = tabSelector.value;

    const formData = {
      action: "add",
      tab: currentTab,
      Date: dateInput.value,
      Note: document.getElementById("note").value,
    };

    if (currentTab === "Expenses" || currentTab === "Income") {
      formData.Category = document.getElementById("itemName").value;
      formData.Amount = document.getElementById("amount").value;
    } else if (currentTab === "Medicines") {
      formData.Medicine = document.getElementById("itemName").value;
      formData.Quantity = document.getElementById("quantity").value;
      formData.Cost = document.getElementById("amount").value;
    } else if (currentTab === "Investments") {
      formData.Type = document.getElementById("itemName").value;
      formData.Amount = document.getElementById("amount").value;
      formData.Frequency = document.getElementById("quantity").value;
    }

    // Check internet
    if (!navigator.onLine) {
      const pending = JSON.parse(
        localStorage.getItem("pendingEntries") || "[]",
      );
      pending.push(formData);
      localStorage.setItem("pendingEntries", JSON.stringify(pending));
      showToast("Offline: Entry saved to device", "warning");
      modal.classList.add("hidden");
      expenseForm.reset();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = "Syncing...";

    try {
      await fetch(API_URL, {
        method: "POST",
        mode: "no-cors",
        body: JSON.stringify(formData),
      });
      modal.classList.add("hidden");
      expenseForm.reset();
      dateInput.value = today;
      showToast(`${currentTab} entry saved!`);
      await fetchAllData();
    } catch (err) {
      showToast("Cloud failed. Saved to device.", "warning");
      const pending = JSON.parse(
        localStorage.getItem("pendingEntries") || "[]",
      );
      pending.push(formData);
      localStorage.setItem("pendingEntries", JSON.stringify(pending));
    } finally {
      submitBtn.innerHTML = originalContent;
      submitBtn.disabled = false;
    }
  };

  // --- DELETE DATA ---
  window.deleteEntry = async (id) => {
    if (!confirm("Are you sure?")) return;
    try {
      await fetch(API_URL, {
        method: "POST",
        mode: "no-cors",
        body: JSON.stringify({
          action: "delete",
          id: id,
          tab: tabSelector.value,
        }),
      });
      showToast("Entry deleted");
      fetchAllData();
    } catch (err) {
      showToast("Delete failed", "error");
    }
  };

  // --- EXPORT TO CSV ---
  if (exportBtn) {
    exportBtn.onclick = () => {
      if (!currentFetchedData.length)
        return showToast("No data to export", "error");

      const headers = ["Date", "Item/Category", "Qty/Freq", "Note", "Amount"];
      const csv = currentFetchedData.map((row) => {
        const d = row.Date
          ? new Date(row.Date).toLocaleDateString("en-IN")
          : "N/A";
        const itm = row.Category || row.Medicine || row.Type || "Other";
        const q = row.Quantity || row.Frequency || "-";
        const n = (row.Note || row.Notes || "-").replace(/"/g, '""');
        const v = row.Amount || row.Cost || 0;
        return `"${d}","${itm}","${q}","${n}",${v}`;
      });

      const blob = new Blob([[headers.join(","), ...csv].join("\n")], {
        type: "text/csv",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ExpenseEngine_${tabSelector.value}.csv`;
      a.click();
      showToast("CSV Downloaded");
    };
  }

  // --- FETCH & SUMMARIZE ---
  async function fetchAllData() {
    if (!tableBody) return;
    tableBody.innerHTML = `<tr><td colspan="5" class="p-20 text-center animate-pulse text-indigo-500 uppercase text-xs font-bold">Syncing...</td></tr>`;

    try {
      const tabs = ["Income", "Expenses", "Medicines", "Investments"];
      const results = await Promise.all(
        tabs.map((t) => fetch(`${API_URL}?tab=${t}`).then((res) => res.json())),
      );

      const totalInc = updateCard(totalIncEl, results[0]);
      const totalExp = updateCard(totalSpentEl, results[1]);
      const totalMed = updateCard(totalMedEl, results[2]);
      const totalInv = updateCard(totalInvEl, results[3]);

      const net = totalInc - (totalExp + totalMed + totalInv);
      if (netBalanceEl) {
        netBalanceEl.innerText = `₹${net.toLocaleString("en-IN")}`;
        net < 0
          ? netBalanceEl.classList.add("text-rose-200")
          : netBalanceEl.classList.remove("text-rose-200");
      }

      const activeTabIndex = tabs.indexOf(tabSelector.value);
      currentFetchedData = results[activeTabIndex] || [];
      renderTable(currentFetchedData);
    } catch (err) {
      showToast("Showing cached view", "warning");
    }
  }

  function updateCard(element, data) {
    if (!element) return 0;
    const total = data.reduce(
      (sum, row) => sum + parseFloat(row.Amount || row.Cost || 0),
      0,
    );
    element.innerText = `₹${total.toLocaleString("en-IN")}`;
    return total;
  }

  function renderTable(data) {
    tableBody.innerHTML = "";
    if (!data.length) {
      tableBody.innerHTML = `<tr><td colspan="5" class="p-20 text-center text-slate-400 italic">No entries found.</td></tr>`;
      return;
    }

    data
      .slice()
      .reverse()
      .forEach((row) => {
        const tr = document.createElement("tr");
        tr.className =
          "hover:bg-indigo-50/30 transition-all border-b border-slate-50 group";
        const amt = parseFloat(row.Amount || row.Cost || 0);
        const label = row.Category || row.Medicine || row.Type || "Other";
        const subInfo = row.Frequency
          ? `Freq: ${row.Frequency}`
          : row.Quantity
            ? `Qty: ${row.Quantity}`
            : "";
        const date = row.Date
          ? new Date(row.Date).toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
            })
          : "N/A";

        tr.innerHTML = `
        <td class="px-4 md:px-6 py-4 text-sm font-medium text-slate-500">${date}</td>
        <td class="px-4 md:px-6 py-4">
          <div class="flex flex-col">
            <span class="bg-indigo-500/10 text-indigo-600 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-tighter border border-indigo-100 w-fit">${label}</span>
            <span class="text-[10px] text-slate-400 font-normal block">${subInfo}</span>
          </div>
        </td>
        <td class="px-4 md:px-6 py-4 text-sm text-slate-400 italic break-words">${row.Note || row.Notes || "-"}</td>
        <td class="px-4 md:px-6 py-4 text-right font-black text-slate-700">₹${amt.toLocaleString("en-IN")}</td>
        <td class="px-4 md:px-6 py-4 text-center">
          <button onclick="deleteEntry('${row.ID}')" class="text-slate-300 hover:text-rose-500 transition-all p-3 -m-2 block mx-auto"><span class="text-lg">✕</span></button>
        </td>`;
        tableBody.appendChild(tr);
      });
  }

  // --- Search Logic (Restored & Protected) ---
  if (searchInput) {
    searchInput.oninput = () => {
      const term = searchInput.value.toLowerCase().trim();
      if (!term) {
        renderTable(currentFetchedData);
        return;
      }

      const filtered = currentFetchedData.filter((row) => {
        const category = (
          row.Category ||
          row.Medicine ||
          row.Type ||
          ""
        ).toLowerCase();
        const note = (row.Note || row.Notes || "").toLowerCase();
        const amount = (row.Amount || row.Cost || "").toString();
        const date = row.Date
          ? new Date(row.Date).toLocaleDateString("en-IN").toLowerCase()
          : "";

        return (
          category.includes(term) ||
          note.includes(term) ||
          amount.includes(term) ||
          date.includes(term)
        );
      });

      renderTable(filtered);
      if (filtered.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="5" class="p-20 text-center opacity-40">🔍 No matching records for "${searchInput.value}"</td></tr>`;
      }
    };
  }

  // --- Event Listeners ---
  window.addEventListener("online", syncOfflineEntries);
  tabSelector.onchange = fetchAllData;

  // Initial Sync & Fetch
  syncOfflineEntries();
  fetchAllData();
});
