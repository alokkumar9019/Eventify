# 🎟 Eventify – Virtual Event Management Platform

Eventify is a web application built with **HTML, CSS, JavaScript**, and **Firebase** for hosting and managing virtual events.  
It includes features for **schedules, speakers, announcements, ticket management, admin event creation, bookmarking, filtering, and dark mode**.

---

## 🚀 Features

- 📅 **Schedule Management** – List, search, and filter sessions by title or bookmark status.
- 🎙 **Speaker Profiles** – View session speakers with images and bios.
- 📢 **Announcements** – Display event-related updates.
- 🖤 **Dark Mode** – Toggle between light and dark themes.
- 🔍 **Search & Filters** – Quickly find sessions.
- 📌 **Bookmarks** – Save your favorite sessions and filter them.
- 🗓 **Add to Calendar** – One-click calendar integration for sessions.
- 📤 **Share Sessions** – Copy link or use the Web Share API.
- 🎟 **My Tickets Page** – See your registered events with status.
- 🔐 **Authentication** – Firebase Email/Password login & sign-up.
- 🛠 **Admin Panel** – Add, edit, and manage events.
- ☁ **Firebase Backend** – Store event data in Firestore and host images in Firebase Storage.

---


---

## 🛠 Tech Stack

- **Frontend**: HTML, CSS, JavaScript
- **Backend**: Firebase Firestore & Authentication
- **Hosting**: Firebase Hosting (optional)

---

## ⚙️ Setup Instructions

Replace the placeholder in app.js with your own Firebase configuration:

export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_AUTH_DOMAIN",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MSG_SENDER_ID",
  appId: "YOUR_APP_ID"
};
