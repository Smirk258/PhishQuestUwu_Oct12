/**
 * File: mail-config.js
 * Feature: Password Recovery Email Endpoint Configuration
 * Purpose: Exposes window.MAIL_SCRIPT_URL pointing to the Google Apps Script web app
 *          that sends 6-digit password reset codes and verifies submitted codes.
 */
// Google Apps Script Web app URL (ends in /exec).
// This file is separate, so uploading a new index.html will not erase it.
window.MAIL_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwqS-zdCx-3ImOS7GArTHIC147tEBPSoxoUk8UOKn2ONCwl1qodBJymHdLKpQiU7y79/exec";
