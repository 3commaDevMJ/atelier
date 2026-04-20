// Mock electron module for web mode
// agent-manager.js calls BrowserWindow.getAllWindows() to emit events
// We intercept those calls and forward to WebSocket clients

const WebSocket = require('ws');

let wssRef = null;

function setWss(wss) { wssRef = wss; }

const BrowserWindow = {
  getAllWindows() {
    // Return fake "windows" that forward send() to WebSocket
    return [{
      isDestroyed() { return false; },
      webContents: {
        send(channel, data) {
          if (!wssRef) return;
          const msg = JSON.stringify({ channel, data });
          for (const client of wssRef.clients) {
            if (client.readyState === WebSocket.OPEN) {
              client.send(msg);
            }
          }
        }
      }
    }];
  }
};

module.exports = { BrowserWindow, app: {}, ipcMain: {}, shell: {} };
module.exports.__setWss = setWss;
