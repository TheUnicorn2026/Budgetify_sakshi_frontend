const app = angular.module('insightsApp', []);

app.controller('InsightsController', function($scope, $http) {
    
    const API_BASE_URL = 'http://127.0.0.1:8000';
    
    $scope.userName = 'User';
    $scope.customerId = null;
    $scope.loading = true;
    $scope.transactions = [];
    $scope.stats = { total: 0, deposit: 0, expense: 0 };
    $scope.categoryBreakdown = [];
    
    // Load user data
    $scope.loadUserData = function() {
        const customerData = localStorage.getItem('customer');
        if (!customerData) {
            window.location.href = '../index.html';
            return;
        }
        
        try {
            const customer = JSON.parse(customerData);
            $scope.userName = customer.name || 'User';
            $scope.customerId = customer.id;
            $scope.loadTransactions();
        } catch (e) {
            window.location.href = '../index.html';
        }
    };
    
    // Load transactions
    $scope.loadTransactions = function() {
        $http.get(`${API_BASE_URL}/transactions/${$scope.customerId}/`)
            .then(function(response) {
                $scope.transactions = response.data;
                $scope.calculateStats();
                $scope.calculateCategoryBreakdown();
                $scope.loading = false;
            })
            .catch(function(error) {
                console.error('Error:', error);
                $scope.loading = false;
            });
    };
    
    // Calculate stats
    $scope.calculateStats = function() {
        $scope.stats.deposit = 0;
        $scope.stats.expense = 0;
        
        $scope.transactions.forEach(function(txn) {
            $scope.stats.deposit += parseFloat(txn.credit_amt) || 0;
            $scope.stats.expense += parseFloat(txn.debit_amt) || 0;
        });
        
        $scope.stats.total = $scope.stats.deposit - $scope.stats.expense;
    };
    
    // Get savings rate
    $scope.getSavingsRate = function() {
        if ($scope.stats.deposit === 0) return 0;
        return ((($scope.stats.deposit - $scope.stats.expense) / $scope.stats.deposit) * 100).toFixed(1);
    };
    
    // Calculate category breakdown
    $scope.calculateCategoryBreakdown = function() {
        const breakdown = {};
        
        $scope.transactions.forEach(function(txn) {
            if (txn.debit_amt > 0) {
                const cat = txn.expense_type || 'other';
                if (!breakdown[cat]) {
                    breakdown[cat] = { amount: 0, count: 0 };
                }
                breakdown[cat].amount += parseFloat(txn.debit_amt);
                breakdown[cat].count += 1;
            }
        });
        
        const icons = {
            food: 'fa-utensils',
            transport: 'fa-car',
            shopping: 'fa-shopping-cart',
            bills: 'fa-file-invoice',
            entertainment: 'fa-film',
            health: 'fa-heartbeat',
            education: 'fa-graduation-cap',
            other: 'fa-ellipsis-h'
        };
        
        $scope.categoryBreakdown = Object.keys(breakdown).map(function(cat) {
            const percentage = $scope.stats.expense > 0 
                ? ((breakdown[cat].amount / $scope.stats.expense) * 100).toFixed(1)
                : 0;
            
            return {
                name: cat.charAt(0).toUpperCase() + cat.slice(1),
                amount: breakdown[cat].amount,
                count: breakdown[cat].count,
                percentage: percentage,
                icon: icons[cat] || 'fa-ellipsis-h'
            };
        }).sort((a, b) => b.amount - a.amount);
    };
    
    // Get most active day
    $scope.getMostActiveDay = function() {
        const days = {};
        $scope.transactions.forEach(function(txn) {
            const date = new Date(txn.date || txn.created_at);
            const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
            days[dayName] = (days[dayName] || 0) + 1;
        });
        
        let maxDay = 'N/A';
        let maxCount = 0;
        Object.keys(days).forEach(function(day) {
            if (days[day] > maxCount) {
                maxCount = days[day];
                maxDay = day;
            }
        });
        
        return maxDay;
    };
    
    $scope.getMostActiveDayCount = function() {
        const day = $scope.getMostActiveDay();
        if (day === 'N/A') return 0;
        
        return $scope.transactions.filter(function(txn) {
            const date = new Date(txn.date || txn.created_at);
            const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
            return dayName === day;
        }).length;
    };
    
    // Get average transaction
    $scope.getAverageTransaction = function() {
        if ($scope.transactions.length === 0) return 0;
        const total = $scope.transactions.reduce((sum, txn) => 
            sum + (parseFloat(txn.credit_amt) || 0) + (parseFloat(txn.debit_amt) || 0), 0
        );
        return total / $scope.transactions.length;
    };
    
    // Get largest expense
    $scope.getLargestExpense = function() {
        if ($scope.transactions.length === 0) return 0;
        return Math.max(...$scope.transactions.map(txn => parseFloat(txn.debit_amt) || 0));
    };
    
    // Get best savings day
    $scope.getBestSavingsDay = function() {
        if ($scope.transactions.length === 0) return 0;
        return Math.max(...$scope.transactions.map(txn => parseFloat(txn.credit_amt) || 0));
    };
    
    // Get income percentage
    $scope.getIncomePercentage = function() {
        const max = Math.max($scope.stats.deposit, $scope.stats.expense);
        if (max === 0) return 0;
        return ($scope.stats.deposit / max) * 100;
    };
    
    // Get expense percentage
    $scope.getExpensePercentage = function() {
        const max = Math.max($scope.stats.deposit, $scope.stats.expense);
        if (max === 0) return 0;
        return ($scope.stats.expense / max) * 100;
    };
    
    // Get top income transactions
    $scope.getTopIncome = function() {
        return $scope.transactions
            .filter(txn => txn.credit_amt > 0)
            .sort((a, b) => b.credit_amt - a.credit_amt)
            .map(txn => ({
                ...txn,
                time: formatTime(txn.date || txn.created_at)
            }));
    };
    
    // Get top expense transactions
    $scope.getTopExpenses = function() {
        return $scope.transactions
            .filter(txn => txn.debit_amt > 0)
            .sort((a, b) => b.debit_amt - a.debit_amt)
            .map(txn => ({
                ...txn,
                time: formatTime(txn.date || txn.created_at)
            }));
    };
    
    // Format time
    function formatTime(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }
    
    // Calculate health score
    $scope.getHealthScore = function() {
        let score = 0;
        
        // Savings rate (0-40 points)
        const savingsRate = parseFloat($scope.getSavingsRate());
        if (savingsRate >= 20) score += 40;
        else score += (savingsRate / 20) * 40;
        
        // Positive balance (0-30 points)
        if ($scope.stats.total >= 0) score += 30;
        
        // Transaction tracking (0-15 points)
        if ($scope.transactions.length >= 10) score += 15;
        else score += ($scope.transactions.length / 10) * 15;
        
        // Expense control (0-15 points)
        const expenseRatio = $scope.stats.deposit > 0 ? ($scope.stats.expense / $scope.stats.deposit) : 1;
        if (expenseRatio <= 0.8) score += 15;
        else score += Math.max(0, (1 - expenseRatio) * 15);
        
        return Math.round(score);
    };
    
    // Logout
    $scope.customer_logout = function() {
        localStorage.removeItem('access');
        localStorage.removeItem('refresh');
        localStorage.removeItem('customer');
        window.location.href = '../index.html';
    };
    
    // Initialize
    $scope.loadUserData();
});