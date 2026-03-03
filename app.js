// EV Range Predictor - Main Application Logic

// DOM Elements - will be initialized after DOM loads
let batteryPercentageInput, batteryCapacityInput, efficiencyInput, avgSpeedInput;
let calculateBtn, batteryBar, resultsSection, chartSection;
let remainingEnergyEl, estimatedRangeEl, remainingEnergyCard, rangeCard;
let alertsContainer, chargingSuggestion, suggestionContent;
let historyList, clearHistoryBtn;

// Chart instance
let rangeChart = null;

// Mock charging stations data
const chargingStations = [
    { name: "Tesla Supercharger", distance: 2.5, type: "DC Fast", power: "250kW" },
    { name: "ChargePoint Station", distance: 4.2, type: "Level 2", power: "22kW" },
    { name: "EVgo Fast Charging", distance: 6.8, type: "DC Fast", power: "150kW" },
    { name: "Electrify America", distance: 8.1, type: "DC Fast", power: "350kW" },
    { name: "Shell Recharge", distance: 12.3, type: "DC Fast", power: "175kW" }
];

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM Content Loaded - Initializing app...');
    
    // Initialize DOM elements
    initDOMElements();
    
    // Check if running in Electron
    if (typeof window !== 'undefined' && window.platform && window.platform.isElectron) {
        console.log('Running in Electron');
        document.body.classList.add('electron');
        setupElectronListeners();
    }
    
    loadHistory();
    setupEventListeners();
    console.log('App initialized successfully');
});

// Initialize DOM elements
function initDOMElements() {
    batteryPercentageInput = document.getElementById('batteryPercentage');
    batteryCapacityInput = document.getElementById('batteryCapacity');
    efficiencyInput = document.getElementById('efficiency');
    avgSpeedInput = document.getElementById('avgSpeed');
    calculateBtn = document.getElementById('calculateBtn');
    batteryBar = document.getElementById('batteryBar');
    resultsSection = document.getElementById('resultsSection');
    chartSection = document.getElementById('chartSection');
    remainingEnergyEl = document.getElementById('remainingEnergy');
    estimatedRangeEl = document.getElementById('estimatedRange');
    remainingEnergyCard = document.getElementById('remainingEnergyCard');
    rangeCard = document.getElementById('rangeCard');
    alertsContainer = document.getElementById('alertsContainer');
    chargingSuggestion = document.getElementById('chargingSuggestion');
    suggestionContent = document.getElementById('suggestionContent');
    historyList = document.getElementById('historyList');
    clearHistoryBtn = document.getElementById('clearHistoryBtn');
}

// Setup Electron-specific listeners
function setupElectronListeners() {
    // Listen for menu actions from main process
    if (window.electronAPI) {
        window.electronAPI.onNewCalculation(() => {
            // Clear inputs for new calculation
            batteryPercentageInput.value = '';
            batteryCapacityInput.value = '';
            efficiencyInput.value = '';
            avgSpeedInput.value = '';
            batteryBar.style.width = '0%';
            batteryBar.classList.remove('green', 'yellow', 'red');
            resultsSection.style.display = 'none';
            chartSection.style.display = 'none';
            batteryPercentageInput.focus();
        });
        
        window.electronAPI.onClearHistory(() => {
            clearHistory();
        });
        
        // Get app info
        window.electronAPI.getAppVersion().then(version => {
            console.log('App Version:', version);
        });
        
        window.electronAPI.getPlatform().then(platform => {
            console.log('Platform:', platform);
        });
    }
}

// Event Listeners
function setupEventListeners() {
    calculateBtn.addEventListener('click', handleCalculate);
    clearHistoryBtn.addEventListener('click', clearHistory);
    
    // Real-time battery indicator update
    batteryPercentageInput.addEventListener('input', updateBatteryIndicator);
    
    // Enter key support
    [batteryPercentageInput, batteryCapacityInput, efficiencyInput, avgSpeedInput].forEach(input => {
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') handleCalculate();
        });
    });
}

// Update battery indicator bar
function updateBatteryIndicator() {
    const percentage = parseFloat(batteryPercentageInput.value) || 0;
    const clampedPercentage = Math.max(0, Math.min(100, percentage));
    
    batteryBar.style.width = `${clampedPercentage}%`;
    
    // Update color based on percentage
    batteryBar.classList.remove('green', 'yellow', 'red');
    if (clampedPercentage > 50) {
        batteryBar.classList.add('green');
    } else if (clampedPercentage >= 20) {
        batteryBar.classList.add('yellow');
    } else {
        batteryBar.classList.add('red');
    }
}

// Handle calculation
function handleCalculate() {
    const batteryPercentage = parseFloat(batteryPercentageInput.value);
    const batteryCapacity = parseFloat(batteryCapacityInput.value);
    const efficiency = parseFloat(efficiencyInput.value);
    const avgSpeed = parseFloat(avgSpeedInput.value) || null;
    
    // Validation
    if (!validateInputs(batteryPercentage, batteryCapacity, efficiency)) {
        return;
    }
    
    // Calculate
    const remainingEnergy = calculateRemainingEnergy(batteryPercentage, batteryCapacity);
    let estimatedRange = calculateRange(remainingEnergy, efficiency);
    
    // Adjust for speed if provided
    if (avgSpeed) {
        estimatedRange = adjustRangeForSpeed(estimatedRange, avgSpeed);
    }
    
    // Display results
    displayResults(remainingEnergy, estimatedRange, batteryPercentage);
    
    // Show chart
    displayChart(batteryCapacity, efficiency, avgSpeed);
    
    // Check for warnings
    checkWarnings(batteryPercentage, estimatedRange);
    
    // Save to history
    saveToHistory({
        batteryPercentage,
        batteryCapacity,
        efficiency,
        avgSpeed,
        remainingEnergy,
        estimatedRange,
        timestamp: new Date().toISOString()
    });
}

// Validate inputs
function validateInputs(batteryPercentage, batteryCapacity, efficiency) {
    if (isNaN(batteryPercentage) || batteryPercentage < 0 || batteryPercentage > 100) {
        showAlert('Please enter a valid battery percentage (0-100)', 'danger');
        return false;
    }
    if (isNaN(batteryCapacity) || batteryCapacity <= 0) {
        showAlert('Please enter a valid battery capacity', 'danger');
        return false;
    }
    if (isNaN(efficiency) || efficiency <= 0) {
        showAlert('Please enter a valid efficiency value', 'danger');
        return false;
    }
    return true;
}

// Core calculations
function calculateRemainingEnergy(batteryPercentage, batteryCapacity) {
    return (batteryPercentage / 100) * batteryCapacity;
}

function calculateRange(remainingEnergy, efficiency) {
    return remainingEnergy / efficiency;
}

function adjustRangeForSpeed(range, avgSpeed) {
    // Efficiency decreases at higher speeds
    // Base efficiency at 60 km/h
    const baseSpeed = 60;
    const speedFactor = Math.pow(baseSpeed / avgSpeed, 0.7);
    return range * speedFactor;
}

// Display results
function displayResults(remainingEnergy, estimatedRange, batteryPercentage) {
    resultsSection.style.display = 'block';
    
    remainingEnergyEl.textContent = formatNumber(remainingEnergy);
    estimatedRangeEl.textContent = formatNumber(estimatedRange);
    
    // Update battery status
    updateBatteryStatus(batteryPercentage, estimatedRange);
    
    // Update card colors based on battery level
    updateCardColors(batteryPercentage, estimatedRange);
    
    // Scroll to results
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Update battery status display
function updateBatteryStatus(batteryPercentage, estimatedRange) {
    const batteryStatusEl = document.getElementById('batteryStatus');
    const batteryStatusIcon = document.getElementById('batteryStatusIcon');
    const batteryStatusCard = document.getElementById('batteryStatusCard');
    const batteryStatusSubtext = document.getElementById('batteryStatusSubtext');
    
    let status = '';
    let icon = '';
    let subtext = '';
    
    if (batteryPercentage > 50) {
        status = 'Good';
        icon = '✅';
        subtext = `${batteryPercentage}% charged`;
    } else if (batteryPercentage >= 20) {
        status = 'Low';
        icon = '⚠️';
        subtext = 'Charge soon';
    } else {
        status = 'Critical';
        icon = '🚨';
        subtext = 'Charge now!';
    }
    
    batteryStatusEl.textContent = status;
    batteryStatusIcon.textContent = icon;
    batteryStatusSubtext.textContent = subtext;
    
    // Update card color
    batteryStatusCard.classList.remove('green', 'yellow', 'red');
    if (batteryPercentage > 50) {
        batteryStatusCard.classList.add('green');
    } else if (batteryPercentage >= 20) {
        batteryStatusCard.classList.add('yellow');
    } else {
        batteryStatusCard.classList.add('red');
    }
}

// Update card colors
function updateCardColors(batteryPercentage, estimatedRange) {
    const batteryStatusCard = document.getElementById('batteryStatusCard');
    
    remainingEnergyCard.classList.remove('green', 'yellow', 'red');
    rangeCard.classList.remove('green', 'yellow', 'red');
    
    if (batteryPercentage > 50) {
        remainingEnergyCard.classList.add('green');
        rangeCard.classList.add('green');
    } else if (batteryPercentage >= 20) {
        remainingEnergyCard.classList.add('yellow');
        rangeCard.classList.add('yellow');
    } else {
        remainingEnergyCard.classList.add('red');
        rangeCard.classList.add('red');
    }
}

// Check and display warnings
function checkWarnings(batteryPercentage, estimatedRange) {
    alertsContainer.innerHTML = '';
    chargingSuggestion.style.display = 'none';
    
    // Low battery warning (< 20%)
    if (batteryPercentage < 20) {
        showAlert('⚠️ Low Battery! Charge soon to avoid getting stranded.', 'warning');
    }
    
    // Critical range alert (< 10 km)
    if (estimatedRange < 10) {
        showAlert('🚨 Critical Alert! Range is less than 10 km. Find charging immediately!', 'danger');
    }
    
    // Charging station suggestion (< 15 km)
    if (estimatedRange < 15) {
        showChargingSuggestion();
    }
}

// Show alert
function showAlert(message, type) {
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    alert.innerHTML = `
        <span class="alert-icon">${type === 'warning' ? '⚠️' : '🚨'}</span>
        <span>${message}</span>
    `;
    alertsContainer.appendChild(alert);
}

// Show charging station suggestion
function showChargingSuggestion() {
    chargingSuggestion.style.display = 'block';
    
    // Find nearest station
    const nearest = chargingStations.reduce((prev, curr) => 
        prev.distance < curr.distance ? prev : curr
    );
    
    suggestionContent.innerHTML = `
        <p>Your range is critically low. Here is the nearest charging station:</p>
        <div class="charging-station">
            <span class="station-icon">${getStationIcon(nearest.type)}</span>
            <div class="station-info">
                <div class="station-name">${nearest.name}</div>
                <div class="station-details">${nearest.type} • ${nearest.power}</div>
            </div>
            <div class="station-distance">${nearest.distance} km</div>
        </div>
    `;
}

function getStationIcon(type) {
    return type === 'DC Fast' ? '⚡' : '🔌';
}

// Display chart
function displayChart(batteryCapacity, efficiency, avgSpeed) {
    // Check if Chart.js is available
    if (typeof Chart === 'undefined') {
        console.log('Chart.js not available, skipping chart display');
        return;
    }
    
    chartSection.style.display = 'block';
    
    const ctx = document.getElementById('rangeChart').getContext('2d');
    
    // Generate data points
    const labels = [];
    const data = [];
    
    for (let i = 0; i <= 100; i += 10) {
        labels.push(`${i}%`);
        let range = (i / 100) * batteryCapacity / efficiency;
        if (avgSpeed) {
            range = adjustRangeForSpeed(range, avgSpeed);
        }
        data.push(range);
    }
    
    // Destroy existing chart
    if (rangeChart) {
        rangeChart.destroy();
    }
    
    // Create new chart
    rangeChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Estimated Range (km)',
                data: data,
                borderColor: '#6366f1',
                backgroundColor: 'rgba(99, 102, 241, 0.1)',
                borderWidth: 2,
                fill: true,
                tension: 0.4,
                pointRadius: 4,
                pointBackgroundColor: '#6366f1',
                pointBorderColor: '#1c1c20',
                pointBorderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: '#1c1c20',
                    titleColor: '#fafafa',
                    bodyColor: '#a1a1aa',
                    borderColor: '#3f3f46',
                    borderWidth: 1,
                    padding: 12,
                    displayColors: false,
                    callbacks: {
                        label: function(context) {
                            return `Range: ${formatNumber(context.parsed.y)} km`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        color: '#27272a',
                        drawBorder: false
                    },
                    ticks: {
                        color: '#71717a'
                    }
                },
                y: {
                    grid: {
                        color: '#27272a',
                        drawBorder: false
                    },
                    ticks: {
                        color: '#71717a',
                        callback: function(value) {
                            return formatNumber(value) + ' km';
                        }
                    }
                }
            }
        }
    });
}



// History management
function saveToHistory(calculation) {
    let history = JSON.parse(localStorage.getItem('evCalculations') || '[]');
    history.unshift(calculation);
    
    // Keep only last 10 calculations
    if (history.length > 10) {
        history = history.slice(0, 10);
    }
    
    localStorage.setItem('evCalculations', JSON.stringify(history));
    renderHistory();
}

function loadHistory() {
    renderHistory();
}

function renderHistory() {
    const history = JSON.parse(localStorage.getItem('evCalculations') || '[]');
    
    if (history.length === 0) {
        historyList.innerHTML = '<p class="empty-state">No calculations yet</p>';
        clearHistoryBtn.style.display = 'none';
        return;
    }
    
    clearHistoryBtn.style.display = 'block';
    historyList.innerHTML = '';
    
    history.forEach(item => {
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        
        const date = new Date(item.timestamp);
        const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
        
        historyItem.innerHTML = `
            <div class="history-info">
                <div class="history-time">${dateStr} at ${timeStr}</div>
                <div class="history-data">${item.batteryCapacity}Wh • ${item.efficiency}Wh/km</div>
            </div>
            <div class="history-result">
                <div class="history-range">${formatNumber(item.estimatedRange)}</div>
                <div class="history-unit">km</div>
                <div class="history-battery">
                    <span>🔋</span>
                    <span>${item.batteryPercentage}%</span>
                </div>
            </div>
        `;
        
        historyList.appendChild(historyItem);
    });
}

function clearHistory() {
    localStorage.removeItem('evCalculations');
    renderHistory();
}

// Utility functions
function formatNumber(num) {
    if (num >= 1000) {
        return num.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }
    return num.toFixed(1);
}

// Service Worker registration for PWA
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            .then(registration => {
                console.log('SW registered:', registration);
            })
            .catch(error => {
                console.log('SW registration failed:', error);
            });
    });
}
