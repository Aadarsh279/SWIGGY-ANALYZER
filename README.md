# 🍕 Swiggy Expense Dashboard (Chrome Extension)

A powerful, visually stunning Chrome Extension that calculates and visualizes your lifetime spending on Swiggy. 

Curious how much you've spent on late-night cravings? Wondering what your top-ordered restaurants are? This extension connects directly to your active Swiggy session to fetch your entire order history, securely processing everything locally in your browser.

![Swiggy Expense Dashboard Banner](icon.png) <!-- Add a screenshot of your dashboard here later! -->

## ✨ Features

- 💰 **Lifetime Spending Calculation**: Instantly see your total money spent, total orders placed, and average order value.
- 🏆 **Top 10 Restaurants**: Automatically ranks the places you order from the most, complete with order counts and total spent per restaurant.
- 📈 **Dynamic Analytics Dashboard**:
  - **Monthly Spending Trend**: A sleek line graph showing your spending patterns over time.
  - **Order Time Analysis**: Discover at what time of the day you order the most (Morning vs Late Night).
  - **Order Status Breakdown**: A clean doughnut chart analyzing Delivered vs. Cancelled orders.
- 📅 **Smart Date Filters**: Filter your entire dashboard analytics instantly by:
  - Last 30 Days
  - Last 3 Months
  - Last 1 Year
  - All Time
- 🔒 **Privacy First**: 100% secure. It uses your active Chrome session to fetch data locally. No data is ever sent to an external server.
- ⚡ **Offline Caching**: Built-in caching means you don't have to wait for hundreds of orders to be re-fetched every time you open the dashboard.

## 🛠️ Tech Stack

- **Frontend Core**: Vanilla HTML5, CSS3, JavaScript (ES6+).
- **Styling**: Custom CSS with a premium dark-mode, glassmorphism aesthetic inspired by Swiggy's vibrant branding.
- **Data Visualization**: [Chart.js](https://www.chartjs.org/) (bundled locally).
- **Architecture**: Manifest V3 Chrome Extension.

## 🚀 How to Install & Use (Developer Mode)

Since this extension uses internal Swiggy APIs, it is currently designed to be loaded unpacked via Developer Mode.

1. **Download or Clone the Repository**:
   ```bash
   git clone https://github.com/yourusername/swiggy-expense-dashboard.git
   ```
2. **Open Chrome Extensions**:
   Navigate to `chrome://extensions/` in your Google Chrome browser.
3. **Enable Developer Mode**:
   Toggle the "Developer mode" switch in the top right corner.
4. **Load the Extension**:
   Click the **Load unpacked** button in the top left and select the folder where you cloned this repository.
5. **Analyze Your Spending**:
   - Ensure you are logged into [Swiggy.com](https://www.swiggy.com) in a normal tab.
   - Click the new Swiggy extension icon in your Chrome toolbar.
   - Click the **"Sync Orders"** button and watch your personalized dashboard come to life!

## ⚠️ Disclaimer

This project is an independent, open-source tool and is not officially affiliated with, authorized, maintained, sponsored, or endorsed by Swiggy. It uses internal APIs which are subject to change. Use responsibly.
