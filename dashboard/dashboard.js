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
        
        $http({
            method: 'GET',
            url: `${API_BASE_URL}/transactions/${$scope.customerId}/`
        }).then(function(response) {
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
            $scope.loading = false;
            console.log('Transactions loaded:', $scope.transactions.length);
        }).catch(function(error) {
            console.error('Error loading transactions:', error);
            $scope.loading = false;
            showAlert('Failed to load transactions', 'error');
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