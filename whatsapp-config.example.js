// Rock's Phone — WhatsApp Business API config (EXAMPLE — copy to whatsapp-config.js and fill in)
// ============================================================
// 1) You need a Meta WhatsApp Business account (WABA), a verified phone
//    number, and approved template messages — see README, section "واتساب".
// 2) Copy this file to "whatsapp-config.js" in the same folder.
// 3) Paste the values below. NEVER put real tokens in GitHub or send them in chat.
//    whatsapp-config.js is NOT pushed.
// When this file is missing or empty, the app falls back to wa.me links
// (the message is prepared and you press Send in WhatsApp yourself).
window.WHATSAPP_CONFIG = {
  phoneNumberId: "",  // e.g. "123456789012345" from Meta Business / WhatsApp Manager
  accessToken: "",    // a permanent WhatsApp Business access token
  templateReady: "repair_ready",   // approved template name for "phone is ready"
  templateFault: "repair_fault"    // approved template name for "new fault found"
};
