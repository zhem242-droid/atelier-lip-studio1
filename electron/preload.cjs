const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('atelierPlatform', {
  runtime: 'electron',
  platform: process.platform
});
