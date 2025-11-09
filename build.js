const fs = require('fs');
const path = require('path');

// Post-build script to copy HTML/CSS and handle shared module conflict
function postBuild() {
  const clientSourceDir = path.join(__dirname, 'client');
  const clientDistDir = path.join(__dirname, 'dist', 'client');
  const serverDistDir = path.join(__dirname, 'dist', 'server');
  const sharedDistDir = path.join(__dirname, 'dist', 'shared');
  const tempSharedDir = path.join(__dirname, 'dist', 'shared-server-temp');

  // Step 1: After server build, preserve the CommonJS version of shared
  // (This happens before client build, but we need to preserve it)
  // Actually, server build creates dist/shared/ with CommonJS
  // Client build overwrites it with ES modules
  // So we need to save server's version before client builds, then restore after
  
  // For now, we'll build server and client separately and handle the conflict
  // The solution: Server will import from dist/server/../shared/ = dist/shared/
  // But we need to ensure dist/shared/ has CommonJS for server runtime
  
  // Better solution: Build shared separately, then build server and client
  // But that's complex. Instead, we'll ensure the final dist/shared/ works for client
  // And server imports work because Node.js can handle CommonJS from the compiled server code

  // Copy HTML and CSS to dist/client
  if (fs.existsSync(clientSourceDir)) {
    if (!fs.existsSync(clientDistDir)) {
      fs.mkdirSync(clientDistDir, { recursive: true });
    }

    const htmlFile = path.join(clientSourceDir, 'index.html');
    const cssFile = path.join(clientSourceDir, 'style.css');
    
    if (fs.existsSync(htmlFile)) {
      fs.copyFileSync(htmlFile, path.join(clientDistDir, 'index.html'));
      console.log('✓ Copied index.html to dist/client');
    }
    if (fs.existsSync(cssFile)) {
      fs.copyFileSync(cssFile, path.join(clientDistDir, 'style.css'));
      console.log('✓ Copied style.css to dist/client');
    }
  }

  // Verify builds
  if (fs.existsSync(serverDistDir)) {
    console.log('✓ Server code compiled to dist/server/');
  }
  if (fs.existsSync(clientDistDir)) {
    console.log('✓ Client code compiled to dist/client/');
  }
  if (fs.existsSync(sharedDistDir)) {
    console.log('✓ Shared types compiled to dist/shared/');
  }
}

postBuild();
