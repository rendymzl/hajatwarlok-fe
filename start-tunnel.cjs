const localtunnel = require('localtunnel');
const { spawn } = require('child_process');

// Start the Vite development server
console.log('Starting Vite development server...');
const viteProcess = spawn('npm', ['run', 'dev'], { 
  stdio: 'inherit',
  shell: true
});

viteProcess.on('error', (error) => {
  console.error('Failed to start Vite server:', error);
});

viteProcess.on('spawn', () => {
  console.log('Vite server started successfully');
  
  // Wait a moment for the server to start, then create tunnel
  setTimeout(async () => {
    try {
      console.log('Creating local tunnel...');
      // Remove the subdomain to avoid password requirement
      const tunnel = await localtunnel({ 
        port: 5176 // Updated to match the actual port
      });
      
      console.log('=====================================');
      console.log('Local development server is running!');
      console.log('Local URL: https://localhost:5176');
      console.log('Public URL (for iPhone):', tunnel.url);
      console.log('=====================================');
      console.log('Use the Public URL to access the app on your iPhone');
      console.log('Press Ctrl+C to stop both the server and tunnel');
      
      tunnel.on('close', () => {
        console.log('Tunnel closed');
      });
      
    } catch (error) {
      console.error('Error creating tunnel:', error);
    }
  }, 3000); // Wait 3 seconds for server to start
});

// Handle process termination
process.on('SIGINT', () => {
  console.log('Shutting down...');
  viteProcess.kill();
  process.exit(0);
});