const app = angular.module('suggestionsApp', []);

app.controller('SuggestionsController', function($scope, $http) {
    
    const API_BASE_URL = 'http://127.0.0.1:8000';
    
    $scope.userName = 'User';
    $scope.customerId = null;
    $scope.loading = true;
    $scope.transactions = [];
    $scope.stats = {
        total: 0,
        deposit: 0,
        expense: 0
    };
    $scope.suggestions = [];
    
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
            console.error('Error:', e);
            window.location.href = '../index.html';
        }
    };
    
    // Load transactions
    $scope.loadTransactions = function() {
        $http.get(`${API_BASE_URL}/transactions/${$scope.customerId}/`)
            .then(function(response) {
                $scope.transactions = response.data;
                $scope.calculateStats();
                $scope.generateSuggestions();
                $scope.loading = false;
            })
            .catch(function(error) {
                console.error('Error loading transactions:', error);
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
    
    // Get top expense category
    $scope.getTopExpenseCategory = function() {
        const breakdown = {};
        $scope.transactions.forEach(function(txn) {
            if (txn.debit_amt > 0) {
                const cat = txn.expense_type || 'other';
                breakdown[cat] = (breakdown[cat] || 0) + parseFloat(txn.debit_amt);
            }
        });
        
        let topCategory = 'None';
        let maxAmount = 0;
        
        Object.keys(breakdown).forEach(function(cat) {
            if (breakdown[cat] > maxAmount) {
                maxAmount = breakdown[cat];
                topCategory = cat.charAt(0).toUpperCase() + cat.slice(1);
            }
        });
        
        return topCategory;
    };
    
    // Get recommended savings (20% of income)
    $scope.getRecommendedSavings = function() {
        return $scope.stats.deposit * 0.2;
    };
    
    // Get goal progress
    $scope.getGoalProgress = function() {
        const recommended = $scope.getRecommendedSavings();
        if (recommended === 0) return 0;
        return Math.min(100, (($scope.stats.total / recommended) * 100).toFixed(1));
    };
    
    // Get transaction counts
    $scope.getCreditCount = function() {
        return $scope.transactions.filter(t => t.credit_amt > 0).length;
    };
    
    $scope.getDebitCount = function() {
        return $scope.transactions.filter(t => t.debit_amt > 0).length;
    };
    
    // Generate AI suggestions
    $scope.generateSuggestions = function() {
        $scope.suggestions = [];
        
        // Suggestion 1: High spending alert
        if ($scope.stats.expense > $scope.stats.deposit * 0.8) {
            $scope.suggestions.push({
                title: 'High Spending Alert',
                description: 'Your expenses are over 80% of your income. Consider reducing non-essential spending to build savings.',
                icon: 'fa-exclamation-triangle',
                priority: 'high',
                impact: $scope.stats.expense * 0.2
            });
        }
        
        // Suggestion 2: Savings opportunity
        const savingsRate = parseFloat($scope.getSavingsRate());
        if (savingsRate < 20 && savingsRate >= 0) {
            $scope.suggestions.push({
                title: 'Increase Your Savings',
                description: `You're currently saving ${savingsRate}% of your income. Try to reach 20% by cutting back on discretionary spending.`,
                icon: 'fa-piggy-bank',
                priority: 'medium',
                impact: ($scope.stats.deposit * 0.2) - $scope.stats.total
            });
        }
        
        // Suggestion 3: Category-specific advice
        const topCategory = $scope.getTopExpenseCategory().toLowerCase();
        if (topCategory !== 'none' && topCategory !== 'other') {
            const categoryAdvice = {
                food: 'Consider meal planning and cooking at home more often to reduce food expenses.',
                transport: 'Explore carpooling, public transport, or fuel-efficient routes to save on transportation.',
                shopping: 'Create a shopping list and stick to it. Wait 24 hours before making impulse purchases.',
                entertainment: 'Look for free or low-cost entertainment alternatives like parks, free events, or streaming services.',
                bills: 'Review your subscriptions and utilities. You might find better deals or unused services to cancel.',
                health: 'Consider preventive care to avoid costly treatments. Look into generic medications.'
            };
            
            if (categoryAdvice[topCategory]) {
                $scope.suggestions.push({
                    title: `Optimize ${topCategory.charAt(0).toUpperCase() + topCategory.slice(1)} Spending`,
                    description: categoryAdvice[topCategory],
                    icon: 'fa-lightbulb',
                    priority: 'medium',
                    impact: $scope.stats.expense * 0.15
                });
            }
        }
        
        // Suggestion 4: Emergency fund
        const emergencyFund = $scope.stats.expense * 3; // 3 months expenses
        if ($scope.stats.total < emergencyFund) {
            $scope.suggestions.push({
                title: 'Build Emergency Fund',
                description: `Your emergency fund should cover 3-6 months of expenses (₹${emergencyFund.toFixed(0)}). Start setting aside money each month.`,
                icon: 'fa-shield-alt',
                priority: 'high',
                impact: 0
            });
        }
        
        // Suggestion 5: Good job message
        if (savingsRate >= 20) {
            $scope.suggestions.push({
                title: 'Excellent Financial Health!',
                description: `You're saving ${savingsRate}% of your income - that's fantastic! Consider investing these savings for long-term growth.`,
                icon: 'fa-star',
                priority: 'low',
                impact: 0
            });
        }
        
        // If no suggestions, add a default one
        if ($scope.suggestions.length === 0) {
            $scope.suggestions.push({
                title: 'Keep Up the Good Work!',
                description: 'Your financial habits look good. Keep tracking your expenses and maintain this balance.',
                icon: 'fa-thumbs-up',
                priority: 'low',
                impact: 0
            });
        }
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