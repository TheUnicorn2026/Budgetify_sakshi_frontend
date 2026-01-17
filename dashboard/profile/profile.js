// Parse customer data from localStorage
let customer = null;
let customer_id = null;

try {
    const customerData = localStorage.getItem('customer');
    if (customerData) {
        customer = JSON.parse(customerData);
        customer_id = customer.id;
    }
} catch (error) {
    console.error('Error parsing customer data:', error);
}

if (!customer_id) {
    console.error('Customer ID not found');
    showMessage('Customer data not found. Please log in again.', 'error');
} else {
    // Display customer information
    document.getElementById('customer-id').textContent = customer.id;
    document.getElementById('customer-name').textContent = customer.name;
    document.getElementById('customer-email').textContent = customer.email;
    document.getElementById('customer-phone').textContent = customer.phone;
    document.getElementById('customer-type').textContent = customer.type;

    // Fetch existing profile image
    fetchExistingImage(customer_id);
}

// File selection handler
document.getElementById('image-file').addEventListener('change', function(e) {
    const file = e.target.files[0];
    const button = document.querySelector('.upload-btn');
    const fileNameDiv = document.getElementById('file-name');

    if (file && file.type.startsWith('image/')) {
        button.disabled = false;
        fileNameDiv.textContent = `Selected: ${file.name}`;
    } else {
        button.disabled = true;
        fileNameDiv.textContent = '';
        if (file) {
            showMessage('Please select a valid image file.', 'error');
        }
    }
});

// Form submission handler
document.getElementById('upload-form').addEventListener('submit', function(e) {
    e.preventDefault();
    
    const fileInput = document.getElementById('image-file');
    const file = fileInput.files[0];

    if (file) {
        convertToBase64(file, function(base64Image) {
            fetch(`http://127.0.0.1:8000/customer/${customer_id}/image-upload/`, {
                method: 'POST',
                body: JSON.stringify({ profile_image_base64: base64Image }),
                headers: {
                    'Content-Type': 'application/json'
                }
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    showMessage('Profile image updated successfully!', 'success');
                    displayImage(base64Image);
                    fileInput.value = '';
                    document.getElementById('file-name').textContent = '';
                    document.querySelector('.upload-btn').disabled = true;
                } else {
                    showMessage('Failed to upload image. Please try again.', 'error');
                }
            })
            .catch(error => {
                console.error('Error:', error);
                showMessage('Failed to upload image. Please try again.', 'error');
            });
        });
    }
});

// Helper functions
function convertToBase64(file, callback) {
    const reader = new FileReader();
    reader.onloadend = function () {
        callback(reader.result);
    };
    reader.readAsDataURL(file);
}

function fetchExistingImage(customer_id) {
    fetch(`http://127.0.0.1:8000/customer/${customer_id}/image-upload/`)
        .then(response => response.json())
        .then(data => {
            if (data.profile_image_base64) {
                displayImage(data.profile_image_base64);
            }
        })
        .catch(error => {
            console.error('Error fetching existing image:', error);
        });
}

function displayImage(base64Image) {
    const profileImage = document.getElementById('profile-image');
    const placeholder = document.getElementById('image-placeholder');
    
    profileImage.src = base64Image;
    profileImage.style.display = 'block';
    placeholder.style.display = 'none';
}

function showMessage(text, type) {
    const messageDiv = document.getElementById('message');
    messageDiv.textContent = text;
    messageDiv.className = 'message ' + type;
    
    setTimeout(() => {
        messageDiv.style.display = 'none';
    }, 5000);
}