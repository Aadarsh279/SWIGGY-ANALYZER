// Configuration
const SWIGGY_API_URL = "https://www.swiggy.com/dapi/order/all";

// State
let allOrders = [];
let charts = {};

// DOM Elements
const syncBtn = document.getElementById("sync-btn");
const statusText = document.getElementById("status-text");
const progressContainer = document.getElementById("progress-container");
const progressBar = document.getElementById("progress-bar");
const filtersBar = document.getElementById("filters-bar");
const filterBtns = document.querySelectorAll(".filter-btn");

const totalSpentEl = document.getElementById("total-spent");
const totalOrdersEl = document.getElementById("total-orders");
const avgOrderEl = document.getElementById("avg-order");
const topRestaurantsBody = document.getElementById("top-restaurants-body");

// Initialize
document.addEventListener("DOMContentLoaded", async () => {
    // Filter Buttons
    filterBtns.forEach(btn => {
        btn.addEventListener("click", (e) => {
            filterBtns.forEach(b => b.classList.remove("active"));
            e.target.classList.add("active");
            applyFilter(e.target.dataset.filter);
        });
    });

    // Check if we have cached data
    chrome.storage.local.get(["swiggyOrders"], (result) => {
        if (result.swiggyOrders && result.swiggyOrders.length > 0) {
            allOrders = result.swiggyOrders;
            statusText.innerText = `Loaded ${allOrders.length} past orders from cache.`;
            filtersBar.style.display = "flex";
            applyFilter("all"); // Default to all time on load
        }
    });

    syncBtn.addEventListener("click", startSync);
});

async function startSync() {
    allOrders = [];
    syncBtn.disabled = true;
    progressContainer.style.display = "block";
    progressBar.style.width = "0%";
    
    let lastOrderId = "";
    let hasMore = true;
    let pageCount = 0;

    try {
        while (hasMore) {
            statusText.innerText = `Fetching orders... (Page ${pageCount + 1})`;
            
            const url = lastOrderId ? `${SWIGGY_API_URL}?order_id=${lastOrderId}` : SWIGGY_API_URL;
            const response = await fetch(url);
            
            if (response.status === 401 || response.status === 403) {
                throw new Error("Unauthorized. Please log into Swiggy.com in another tab, then try again.");
            }
            if (!response.ok) {
                throw new Error(`API Error: ${response.status}`);
            }

            const json = await response.json();
            
            // Extract orders array safely
            let ordersBatch = [];
            if (json.data && json.data.orders) {
                ordersBatch = json.data.orders;
            } else if (json.data && Array.isArray(json.data)) {
                ordersBatch = json.data;
            } else if (Array.isArray(json)) {
                ordersBatch = json;
            }

            if (!ordersBatch || ordersBatch.length === 0) {
                hasMore = false;
                break;
            }

            allOrders = allOrders.concat(ordersBatch);
            pageCount++;
            
            // Update progress (fake width since we don't know total)
            progressBar.style.width = `${Math.min(95, pageCount * 10)}%`;

            // Get the last order id for pagination
            const lastItem = ordersBatch[ordersBatch.length - 1];
            // Look for order_id or id
            const currentLastId = lastItem.order_id || lastItem.id || lastItem.orderId;
            
            if (!currentLastId || currentLastId === lastOrderId) {
                hasMore = false; // Prevent infinite loop if API doesn't paginate right
            } else {
                lastOrderId = currentLastId;
                // Add a small delay to avoid rate limiting
                await new Promise(resolve => setTimeout(resolve, 500));
            }
        }

        progressBar.style.width = "100%";
        statusText.innerText = `Successfully synced ${allOrders.length} orders!`;
        
        // Save to cache
        chrome.storage.local.set({ swiggyOrders: allOrders });
        
        filtersBar.style.display = "flex";
        
        // Reset filter to All Time
        filterBtns.forEach(b => b.classList.remove("active"));
        document.querySelector('[data-filter="all"]').classList.add("active");
        
        applyFilter("all");

    } catch (error) {
        statusText.innerText = `Error: ${error.message}`;
        statusText.style.color = "#ff4444";
        progressBar.style.backgroundColor = "#ff4444";
    } finally {
        syncBtn.disabled = false;
        setTimeout(() => {
            progressContainer.style.display = "none";
        }, 2000);
    }
}

function applyFilter(filterType) {
    if (!allOrders || allOrders.length === 0) return;

    let filteredOrders = [];
    const now = new Date();

    if (filterType === "all") {
        filteredOrders = allOrders;
    } else {
        filteredOrders = allOrders.filter(order => {
            const dateStr = order.order_time || order.createdAt || order.orderTime;
            if (!dateStr) return false;
            const orderDate = new Date(dateStr);
            const diffTime = Math.abs(now - orderDate);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            
            if (filterType === "30days") return diffDays <= 30;
            if (filterType === "3months") return diffDays <= 90;
            if (filterType === "year") return diffDays <= 365;
            return true;
        });
    }

    processAndRenderData(filteredOrders);
}

function processAndRenderData(orders) {
    if (!orders || orders.length === 0) {
        totalSpentEl.innerText = "₹0";
        totalOrdersEl.innerText = "0";
        avgOrderEl.innerText = "₹0";
        topRestaurantsBody.innerHTML = `<tr><td colspan="4" class="empty-state">No data available for this period.</td></tr>`;
        if (charts.monthly) charts.monthly.destroy();
        if (charts.status) charts.status.destroy();
        if (charts.time) charts.time.destroy();
        return;
    }

    let totalSpent = 0;
    let validOrdersCount = 0;
    const monthlyData = {};
    const restaurantData = {};
    const statusData = { "Delivered": 0, "Cancelled": 0, "Other": 0 };
    const timeData = Array(24).fill(0);

    orders.forEach(order => {
        // Extract total cost
        const cost = parseFloat(order.order_total || order.net_total || order.totalAmount || order.total_amount || 0);
        
        // Skip orders with zero cost or cancelled if cost is not charged
        // For Swiggy, check order status (usually order_status)
        const status = (order.order_status || order.status || "Completed").toString().toLowerCase();
        
        if (status.includes("cancel")) {
            statusData["Cancelled"]++;
        } else if (status.includes("deliver") || status.includes("complet")) {
            statusData["Delivered"]++;
            totalSpent += cost;
            validOrdersCount++;
            
            // Extract Date
            const dateStr = order.order_time || order.createdAt || order.orderTime;
            let date = dateStr ? new Date(dateStr) : new Date();
            const monthYear = `${date.toLocaleString('default', { month: 'short' })} ${date.getFullYear()}`;
            
            if (!monthlyData[monthYear]) {
                monthlyData[monthYear] = 0;
            }
            monthlyData[monthYear] += cost;

            // Extract Time of Day
            const hour = date.getHours();
            timeData[hour]++;

            // Extract Restaurant
            const restName = order.restaurant_name || order.restaurantName || (order.restaurant && order.restaurant.name) || "Unknown Restaurant";
            if (!restaurantData[restName]) {
                restaurantData[restName] = { name: restName, spent: 0, count: 0 };
            }
            restaurantData[restName].spent += cost;
            restaurantData[restName].count += 1;
            
        } else {
            statusData["Other"]++;
        }
    });

    // Update Metrics UI
    totalSpentEl.innerText = `₹${totalSpent.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    totalOrdersEl.innerText = validOrdersCount;
    avgOrderEl.innerText = validOrdersCount > 0 ? `₹${(totalSpent / validOrdersCount).toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : '₹0';

    // Render Monthly Chart
    renderMonthlyChart(monthlyData);
    
    // Render Status Chart
    renderStatusChart(statusData);

    // Render Time Chart
    renderTimeChart(timeData);

    // Render Top Restaurants
    renderTopRestaurants(restaurantData);
}

function renderMonthlyChart(monthlyData) {
    const ctx = document.getElementById('monthlyChart').getContext('2d');
    
    // Sort chronologically
    const labels = Object.keys(monthlyData).sort((a, b) => {
        return new Date(a) - new Date(b);
    });
    const data = labels.map(label => monthlyData[label]);

    if (charts.monthly) charts.monthly.destroy();

    charts.monthly = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Monthly Spending (₹)',
                data: data,
                backgroundColor: 'rgba(252, 128, 25, 0.2)',
                borderColor: '#fc8019',
                borderWidth: 2,
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: { 
                    beginAtZero: true,
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: { color: '#a0a5b1' }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: '#a0a5b1' }
                }
            }
        }
    });
}

function renderStatusChart(statusData) {
    const ctx = document.getElementById('statusChart').getContext('2d');
    
    if (charts.status) charts.status.destroy();

    charts.status = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(statusData),
            datasets: [{
                data: Object.values(statusData),
                backgroundColor: [
                    '#28a745', // Delivered
                    '#ff4444', // Cancelled
                    '#a0a5b1'  // Other
                ],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { 
                    position: 'bottom',
                    labels: { color: '#fff' }
                }
            },
            cutout: '70%'
        }
    });
}

function renderTimeChart(timeData) {
    const ctx = document.getElementById('timeChart').getContext('2d');
    
    const labels = Array.from({length: 24}, (_, i) => {
        const ampm = i >= 12 ? 'PM' : 'AM';
        const hour = i % 12 || 12;
        return `${hour} ${ampm}`;
    });

    if (charts.time) charts.time.destroy();

    charts.time = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Orders',
                data: timeData,
                backgroundColor: 'rgba(252, 128, 25, 0.2)',
                borderColor: '#fc8019',
                borderWidth: 2,
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: { 
                    beginAtZero: true,
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: { color: '#a0a5b1', stepSize: 1 }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: '#a0a5b1', maxTicksLimit: 8 }
                }
            }
        }
    });
}

function renderTopRestaurants(restaurantData) {
    const sortedRests = Object.values(restaurantData)
        .sort((a, b) => b.spent - a.spent)
        .slice(0, 10);

    topRestaurantsBody.innerHTML = "";

    if (sortedRests.length === 0) {
        topRestaurantsBody.innerHTML = `<tr><td colspan="4" class="empty-state">No valid restaurant data found.</td></tr>`;
        return;
    }

    sortedRests.forEach((rest, index) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td class="col-rank">#${index + 1}</td>
            <td class="col-name"><strong>${rest.name}</strong></td>
            <td class="col-orders">${rest.count}</td>
            <td class="col-spent" style="color: var(--swiggy-orange); font-weight: 600;">₹${rest.spent.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</td>
        `;
        topRestaurantsBody.appendChild(tr);
    });
}
