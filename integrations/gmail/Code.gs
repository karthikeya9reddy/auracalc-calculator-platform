// Install in the owner's Apps Script project. No coordinates or visitor email are collected.
function doPost(event) {
  const json = value => ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
  const properties = PropertiesService.getScriptProperties();
  const secret = properties.getProperty('FEEDBACK_SECRET');
  if (!secret || secret.length < 32 || !event.postData || event.postData.contents.length > 8192) return json({accepted:false});
  const data = JSON.parse(event.postData.contents);
  if (data.secret !== secret || !['idea','usability','calculation','accessibility'].includes(data.type) ||
      typeof data.message !== 'string' || !data.message.trim() || data.message.length > 1200 ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(data.id)) return json({accepted:false});
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return json({busy:true});
  try {
    const now = Date.now();
    const recent = JSON.parse(properties.getProperty('recent') || '[]').filter(item => now - item.time < 3600000);
    if (recent.some(item => item.id === data.id)) return json({accepted:true,id:data.id});
    if (recent.length >= 20 || recent.some(item => now - item.time < 5000) || MailApp.getRemainingDailyQuota() < 1)
      return json({busy:true});
    MailApp.sendEmail('ammulukarthik9@gmail.com','AuraCalc feedback · '+data.type,
      data.message+'\n\nReport '+data.id);
    recent.push({id:data.id,time:now});
    properties.setProperty('recent',JSON.stringify(recent));
    return json({accepted:true,id:data.id});
  } finally {lock.releaseLock();}
}
