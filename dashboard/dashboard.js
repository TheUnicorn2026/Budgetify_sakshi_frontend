const app = angular.module('bugetifyApp', [])

app.controller('MainController', function($scope, $http) {
    
    // Configuration - Update with your backend API URL
    const API_BASE_URL = 'http://127.0.0.1:8000';
    
    // Initialize user data
    $scope.userName = 'User';
    $scope.customerId = null;
    $scope.loading = false;
    $scope.showAddForm = false;
    
    // Alert system
    $scope.alert = { show: false, message: '', type: '' };
    
    // Show alert function
    function showAlert(message, type) {
        $scope.alert = {
            show: true,
            message: message,
            type: type
        };
        
        setTimeout(function() {
            $scope.$apply(function() {
                $scope.alert.show = false;
            });
        }, 3000);
    }
    
    // Load user data from localStorage
    $scope.loadUserData = function() {
        const customerData = localStorage.getItem('customer');
        const token = localStorage.getItem('access');
        
        if (!customerData) {
            console.log('No customer data found, redirecting to login...');
            window.location.href = '../index.html';
            return;
        }
        
        try {
            const customer = JSON.parse(customerData);
            $scope.userName = customer.name || 'User';
            $scope.customerId = customer.id;
            console.log('Logged in user:', customer.name, 'ID:', customer.id);
            
            // Load transactions after user data is loaded
            $scope.loadTransactions();
        } catch (e) {
            console.error('Error parsing customer data:', e);
            window.location.href = '../index.html';
        }
    };

    $scope.formType = 'credit';
    
    $scope.stats = {
        total: 0,
        deposit: 0,
        expense: 0
    };
    
    // Format currency for display
    $scope.formatCurrency = function(amount) {
        return amount.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    };
    
    // Calculate progress percentage for goal ring
    $scope.getProgressPercentage = function() {
        if ($scope.stats.deposit === 0) return 0;
        // Show how much is left after expenses (as percentage of deposits)
        const remaining = $scope.stats.total;
        const percentage = (remaining / $scope.stats.deposit) * 100;
        return Math.max(0, Math.min(100, percentage)); // Keep between 0-100
    };
    
    // Calculate stroke offset for SVG ring (283 is circumference of circle)
    $scope.getStrokeDashoffset = function() {
        const percentage = $scope.getProgressPercentage();
        return 283 - (283 * percentage / 100);
    };
    
    // Expense breakdown by category
    $scope.expenseBreakdown = [];
    
    // Calculate expense breakdown from transactions
    $scope.calculateExpenseBreakdown = function() {
        const breakdown = {};
        
        // Group expenses by type
        $scope.transactions.forEach(function(txn) {
            if (txn.debit_amt > 0) {
                const category = txn.expense_type || 'other';
                if (!breakdown[category]) {
                    breakdown[category] = {
                        category: category,
                        amount: 0,
                        count: 0
                    };
                }
                breakdown[category].amount += parseFloat(txn.debit_amt);
                breakdown[category].count += 1;
            }
        });
        
        // Convert to array and calculate percentages
        $scope.expenseBreakdown = Object.values(breakdown).map(function(item) {
            const percentage = $scope.stats.expense > 0 
                ? ((item.amount / $scope.stats.expense) * 100).toFixed(1)
                : 0;
            
            return {
                category: item.category,
                amount: item.amount,
                count: item.count,
                percentage: percentage,
                change: getRandomChange() // You can calculate real change if you track previous month
            };
        });
        
        // Sort by amount descending
        $scope.expenseBreakdown.sort(function(a, b) {
            return b.amount - a.amount;
        });
        
        console.log('Expense breakdown calculated:', $scope.expenseBreakdown);
    };
    
    // Helper function to get icon for category
    $scope.getCategoryIcon = function(category) {
        const icons = {
            'food': 'fa-utensils',
            'transport': 'fa-car',
            'shopping': 'fa-shopping-cart',
            'bills': 'fa-file-invoice',
            'entertainment': 'fa-film',
            'health': 'fa-heartbeat',
            'education': 'fa-graduation-cap',
            'other': 'fa-ellipsis-h'
        };
        return icons[category] || 'fa-ellipsis-h';
    };
    
    // Helper for random change (replace with real calculation if tracking history)
    function getRandomChange() {
        const change = (Math.random() * 30 - 15).toFixed(0);
        return {
            value: Math.abs(change),
            direction: change > 0 ? 'increase' : 'decrease'
        };
    }

    $scope.transactions = [];
    $scope.newTransaction = {
        description: '',
        transactionType: 'credit', // credit or debit
        amount: '',
        deposite_type: 'other',
        expense_type: 'other'
    };

    // Generate unique transaction ID
    function generateTransactionId() {
        const timestamp = Date.now();
        const random = Math.floor(Math.random() * 1000);
        return 'TXN' + timestamp + random;
    }

    // Load all transactions from backend
    $scope.loadTransactions = function() {
        if (!$scope.customerId) {
            console.error('Customer ID not found');
            return;
        }
        
        $scope.loading = true;
        
        const requestUrl = `${API_BASE_URL}/transactions/${$scope.customerId}/`;
        console.log('Loading transactions for customer ID:', $scope.customerId);
        console.log('Request URL:', requestUrl);
        
        $http({
            method: 'GET',
            url: requestUrl
        }).then(function(response) {
            console.log('Raw response from backend:', response.data);
            
            // Check if response is an array
            if (!Array.isArray(response.data)) {
                console.error('Response is not an array:', response.data);
                $scope.transactions = [];
                $scope.loading = false;
                showAlert('Invalid response format from server', 'error');
                return;
            }
            
            $scope.transactions = response.data.map(function(txn) {
                return {
                    id: txn.id,
                    transaction_id: txn.transaction_id,
                    description: txn.description,
                    credit_amt: txn.credit_amt,
                    debit_amt: txn.debit_amt,
                    type: txn.credit_amt > 0 ? 'Credit' : 'Debit',
                    amount: txn.credit_amt > 0 ? txn.credit_amt : txn.debit_amt,
                    deposite_type: txn.deposite_type,
                    expense_type: txn.expense_type,
                    time: formatDateTime(txn.date || txn.created_at)
                };
            });
            
            $scope.calculateStats();
            $scope.calculateExpenseBreakdown();
            $scope.loading = false;
            console.log('Transactions loaded successfully:', $scope.transactions.length);
        }).catch(function(error) {
            console.error('Error loading transactions:', error);
            console.error('Error details:', error.data);
            console.error('Error status:', error.status);
            $scope.loading = false;
            showAlert('Failed to load transactions. Check console for details.', 'error');
        });
    };
    
    // Format datetime to readable format
    function formatDateTime(dateString) {
        if (!dateString) return '';
        const date = new Date(dateString);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        return `${year}-${month}-${day} ${hours}:${minutes}`;
    }
    
    // Calculate statistics from transactions
    $scope.calculateStats = function() {
        $scope.stats.total = 0;
        $scope.stats.deposit = 0;
        $scope.stats.expense = 0;
        
        $scope.transactions.forEach(function(transaction) {
            const creditAmt = parseFloat(transaction.credit_amt) || 0;
            const debitAmt = parseFloat(transaction.debit_amt) || 0;
            
            $scope.stats.deposit += creditAmt;
            $scope.stats.expense += debitAmt;
        });
        
        $scope.stats.total = $scope.stats.deposit - $scope.stats.expense;
        
        console.log('Stats calculated:', {
            deposit: $scope.stats.deposit,
            expense: $scope.stats.expense,
            total: $scope.stats.total,
            transactionCount: $scope.transactions.length
        });
    };
    
    // Toggle add transaction form
    $scope.toggleAddForm = function() {
        $scope.showAddForm = !$scope.showAddForm;
        if (!$scope.showAddForm) {
            $scope.resetForm();
        }
    };
    
    // Reset form
    $scope.resetForm = function() {
        $scope.newTransaction = {
            description: '',
            transactionType: 'credit',
            amount: '',
            deposite_type: 'other',
            expense_type: 'other'
        };
    };

    // Add new transaction
    $scope.addTransaction = function() {
        // Validation
        if (!$scope.newTransaction.description || !$scope.newTransaction.amount) {
            showAlert('Please fill all required fields', 'error');
            return;
        }
        
        if (parseFloat($scope.newTransaction.amount) <= 0) {
            showAlert('Amount must be greater than 0', 'error');
            return;
        }
        
        $scope.loading = true;
        
        // Prepare data according to your backend model
        const transactionData = {
            transaction_id: generateTransactionId(),
            description: $scope.newTransaction.description,
            credit_amt: $scope.newTransaction.transactionType === 'credit' ? parseFloat($scope.newTransaction.amount) : 0,
            debit_amt: $scope.newTransaction.transactionType === 'debit' ? parseFloat($scope.newTransaction.amount) : 0,
            deposite_type: $scope.newTransaction.transactionType === 'credit' ? $scope.newTransaction.deposite_type : 'other',
            expense_type: $scope.newTransaction.transactionType === 'debit' ? $scope.newTransaction.expense_type : 'other',
            customer_id: $scope.customerId
        };
        
        console.log('Sending transaction data:', transactionData);
        
        $http({
            method: 'POST',
            url: `${API_BASE_URL}/transaction/`,
            headers: {
                'Content-Type': 'application/json'
            },
            data: transactionData
        }).then(function(response) {
            console.log('Transaction added:', response.data);
            
            // Reload transactions to get fresh data from backend
            $scope.loadTransactions();
            
            // Reset form and hide
            $scope.resetForm();
            $scope.showAddForm = false;
            $scope.loading = false;
            
            showAlert('Transaction added successfully!', 'success');
        }).catch(function(error) {
            console.error('Error adding transaction:', error);
            $scope.loading = false;
            
            if (error.data && error.data.error) {
                showAlert('Error: ' + JSON.stringify(error.data), 'error');
            } else {
                showAlert('Failed to add transaction. Please try again.', 'error');
            }
        });
    };

    // Watch transaction type and update accordingly
    $scope.$watch('newTransaction.transactionType', function(val) {
        if (val === 'credit') {
            $scope.newTransaction.expense_type = 'other';
        } else {
            $scope.newTransaction.deposite_type = 'other';
        }
    });

    // Logout function
    $scope.customer_logout = function() {
        console.log("Logging out...");
        localStorage.removeItem('access');
        localStorage.removeItem('refresh');
        localStorage.removeItem('customer');
        window.location.href = '../index.html';
    };
    
    // Initialize on load
    $scope.loadUserData();
});