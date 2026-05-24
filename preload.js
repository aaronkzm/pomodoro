const { contextBridge } = require('electron');
const { Notification } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  sendNotification: (title, body) => {
    new Notification({ title, body }).show();
  },
});
