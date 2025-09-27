const ngrok = require('ngrok');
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
      console.log('Creating ngrok tunnel...');
      const url = await ngrok.connect({
        addr: 5174,
        proto: 'http' // http or https
      });
      
      console.log('=====================================');
      console.log('Local development server is running!');
      console.log('Local URL: https://localhost:5177');
      console.log('Public URL (for iPhone):', url);
      console.log('=====================================');
      console.log('Use the Public URL to access the app on your iPhone');
      console.log('Press Ctrl+C to stop both the server and tunnel');
      
    } catch (error) {
      console.error('Error creating ngrok tunnel:', error);
    }
  }, 3000); // Wait 3 seconds for server to start
});

// Handle process termination
process.on('SIGINT', async () => {
  console.log('Shutting down...');
  try {
    await ngrok.kill();
  } catch (error) {
    console.error('Error shutting down ngrok:', error);
  }
  viteProcess.kill();
  process.exit(0);
});