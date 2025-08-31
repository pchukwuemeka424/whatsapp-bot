// Test QR code display functionality
const puppeteer = require('puppeteer');

async function testQRCodeDisplay() {
    console.log('🧪 Testing QR Code Display in Browser...\n');

    try {
        const browser = await puppeteer.launch({
            headless: false,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });

        const page = await browser.newPage();

        // Set viewport
        await page.setViewport({ width: 1280, height: 800 });

        console.log('1. Opening homepage...');
        await page.goto('http://localhost:3000');
        await page.waitForSelector('title');
        const title = await page.title();
        console.log(`   ✅ Homepage loaded: ${title}`);

        console.log('2. Going to registration page...');
        await page.goto('http://localhost:3000/register');
        await page.waitForSelector('form');
        console.log('   ✅ Registration page loaded');

        console.log('3. Filling registration form...');
        await page.type('#full_name', 'Test User');
        await page.type('#username', 'testuser');
        await page.type('#email', 'test@example.com');
        await page.type('#password', '123456');
        await page.type('#confirm_password', '123456');
        await page.click('#terms');

        console.log('4. Submitting registration...');
        await Promise.all([
            page.click('button[type="submit"]'),
            page.waitForNavigation({ waitUntil: 'networkidle0' })
        ]);

        console.log('5. Checking if registration was successful...');
        const currentUrl = page.url();
        if (currentUrl.includes('/login')) {
            console.log('   ✅ Registration successful, redirected to login');
        } else {
            console.log('   ⚠️  Registration might have failed');
        }

        console.log('6. Logging in...');
        await page.type('#email', 'test@example.com');
        await page.type('#password', '123456');

        await Promise.all([
            page.click('button[type="submit"]'),
            page.waitForNavigation({ waitUntil: 'networkidle0' })
        ]);

        console.log('7. Checking login success...');
        const dashboardUrl = page.url();
        if (dashboardUrl.includes('/dashboard')) {
            console.log('   ✅ Login successful, on dashboard');
        } else {
            console.log('   ❌ Login failed');
            await browser.close();
            return;
        }

        console.log('8. Clicking "Add New Device"...');
        await page.click('a[href="/user/devices/add"]');
        await page.waitForNavigation({ waitUntil: 'networkidle0' });

        console.log('9. Filling device form...');
        await page.type('#device_name', 'Test Device');

        console.log('10. Submitting device form...');
        await Promise.all([
            page.click('button[type="submit"]'),
            page.waitForNavigation({ waitUntil: 'networkidle0' })
        ]);

        console.log('11. Waiting for QR code to appear...');
        await page.waitForTimeout(5000);

        console.log('12. Checking for QR code...');
        const qrCodeExists = await page.$('#qrCodeImage');

        if (qrCodeExists) {
            console.log('   ✅ QR Code found!');
            const qrSrc = await page.evaluate(() => {
                const img = document.getElementById('qrCodeImage');
                return img ? img.src : null;
            });

            if (qrSrc && qrSrc.startsWith('data:image/png;base64,')) {
                console.log('   ✅ QR Code has valid base64 data');
                console.log('   🎉 QR Code display is working!');
            } else {
                console.log('   ❌ QR Code src is invalid');
            }
        } else {
            console.log('   ❌ QR Code not found');

            // Check for error messages
            const errorText = await page.evaluate(() => {
                const errorDiv = document.getElementById('errorAlert');
                return errorDiv ? errorDiv.textContent : null;
            });

            if (errorText) {
                console.log('   Error message:', errorText);
            }

            // Check loading spinner
            const loadingSpinner = await page.$('#loadingSpinner');
            if (loadingSpinner) {
                console.log('   Still loading...');
            }
        }

        // Take screenshot for debugging
        await page.screenshot({ path: 'qr-test-screenshot.png', fullPage: true });
        console.log('   📸 Screenshot saved as qr-test-screenshot.png');

        console.log('\n🎯 Test completed!');
        console.log('Check the screenshot and browser console for more details.');

        await browser.close();

    } catch (error) {
        console.error('❌ Test failed:', error.message);
    }
}

// Check if puppeteer is available
try {
    testQRCodeDisplay();
} catch (error) {
    console.log('📦 Installing puppeteer for testing...');
    console.log('Run: npm install puppeteer --save-dev');
    console.log('Then run: node test-qr-display.js');
}
