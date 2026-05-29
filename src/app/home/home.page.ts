import { Component, OnInit } from '@angular/core';
import { IonicModule, AlertController } from '@ionic/angular';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

// IMPORT PLUGIN
import { LocalNotifications, ActionPerformed } from '@capacitor/local-notifications';
import { App } from '@capacitor/app';
import { Share } from '@capacitor/share'; // Pakai Capacitor Share lebih stabil
import { Filesystem } from '@capacitor/filesystem'; // Tambahan izin storage

interface Note {
  id: number;
  title: string;
  content: string;
  createdAt: number;
  reminder?: string; 
}

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: true,
  imports: [IonicModule, FormsModule, CommonModule]
})
export class HomePage implements OnInit {
  notes: Note[] = [];
  selectedNote: Note | null = null;
  isModalOpen = false;
  searchTerm: string = '';

  constructor(private alertController: AlertController) {}

  async ngOnInit() {
    this.loadFromStorage();
    
    // 1. Pembersih otomatis tiap 1 menit
    setInterval(() => {
      this.autoRefreshNotes();
    }, 60000);

    // 2. Listener klik notifikasi
    LocalNotifications.addListener('localNotificationActionPerformed', (notification: ActionPerformed) => {
      const noteIdFromNotif = notification.notification.extra?.noteId;
      if (noteIdFromNotif) {
        const noteToOpen = this.notes.find(n => n.id === noteIdFromNotif);
        if (noteToOpen) {
          this.openNote(noteToOpen);
        }
      }
    });

    // 3. Tombol Back Android
    App.addListener('backButton', async () => {
      if (this.isModalOpen) {
        this.isModalOpen = false;
        this.selectedNote = null;
      } else {
        const alert = await this.alertController.create({
          header: 'Keluar Aplikasi?',
          message: 'Yakin mau keluar dari aplikasi ini?',
          buttons: [
            { text: 'Batal', role: 'cancel' },
            { text: 'Keluar', handler: () => { App.exitApp(); } }
          ]
        });
        await alert.present();
      }
    });

    // 4. LOGIKA IZIN CERDAS (Gabungan Notif & Storage)
    this.mintaIzinAplikasi();
  }

  async mintaIzinAplikasi() {
    try {
      // Cek Izin Notifikasi
      const statusNotif = await LocalNotifications.checkPermissions();
      if (statusNotif.display !== 'granted') {
        await LocalNotifications.requestPermissions();
      }

      // Cek Izin Storage (Penting buat fitur Share di Android tertentu)
      const statusFile = await Filesystem.checkPermissions();
      if (statusFile.publicStorage !== 'granted') {
        await Filesystem.requestPermissions();
      }

      // Buat Channel Notifikasi
      await LocalNotifications.createChannel({
        id: 'alarm--My Notes - Simple And Fast',
        name: 'My Notes - Simple And Fast',
        importance: 5,
        description: 'Channel pengingat catatan',
        sound: undefined,
        visibility: 1,
        vibration: true
      });
    } catch (e) {
      console.log("Sistem Izin Belum Siap");
    }
  }

  autoRefreshNotes() {
    const now = new Date().getTime();
    let changed = false;
    this.notes = this.notes.map(note => {
      if (note.reminder && new Date(note.reminder).getTime() < now) {
        const { reminder, ...rest } = note;
        changed = true;
        return rest as Note;
      }
      return note;
    });
    if (changed) { this.saveToStorage(); }
  }

  loadFromStorage() {
    const savedData = localStorage.getItem('my_simple_notes');
    if (savedData) {
      this.notes = JSON.parse(savedData);
      this.autoRefreshNotes();
    }
  }

  saveToStorage() {
    localStorage.setItem('my_simple_notes', JSON.stringify(this.notes));
  }

  isFuture(reminderDate: string | undefined): boolean {
    if (!reminderDate) return false;
    return new Date(reminderDate).getTime() > new Date().getTime();
  }

  get filteredNotes() {
    const search = this.searchTerm.toLowerCase().trim();
    if (!search) return this.notes;
    return this.notes.filter(note => 
      note.title.toLowerCase().includes(search) || 
      note.content.toLowerCase().includes(search)
    );
  }

  addNewNote() {
    const newNote: Note = { 
      id: Date.now(), 
      title: '', 
      content: '',
      createdAt: Date.now() 
    };
    this.notes.unshift(newNote); 
    this.openNote(newNote);
  }

  openNote(note: Note) {
    this.selectedNote = { ...note }; 
    this.isModalOpen = true;
  }

  async scheduleNotification(note: Note) {
    if (!note.reminder) return;
    const alarmDate = new Date(note.reminder);
    if (alarmDate <= new Date()) return;

    const notificationId = Math.floor(note.id / 1000);
    await LocalNotifications.cancel({ notifications: [{ id: notificationId }] });

    await LocalNotifications.schedule({
      notifications: [
        {
          title: `⏰ Pengingat: ${note.title || 'Catatan Baru'}`,
          body: note.content || 'Klik untuk lihat detailnya!',
          id: notificationId,
          schedule: { at: alarmDate },
          channelId: 'alarm--My Notes - Simple And Fast',
          sound: 'default',
          extra: {
            noteId: note.id 
          }
        }
      ]
    });
  }

  async removeReminder() {
    if (this.selectedNote) {
      const notificationId = Math.floor(this.selectedNote.id / 1000);
      await LocalNotifications.cancel({ notifications: [{ id: notificationId }] });
      this.selectedNote.reminder = undefined;
    }
  }

  async closeAndSave() {
    if (this.selectedNote) {
      const index = this.notes.findIndex(n => n.id === this.selectedNote!.id);
      if (index !== -1) {
        this.notes[index] = { ...this.selectedNote };
        this.notes = [...this.notes]; 
        this.saveToStorage(); 
        
        if (this.selectedNote.reminder) {
          await this.scheduleNotification(this.selectedNote);
        } else {
          const notificationId = Math.floor(this.selectedNote.id / 1000);
          await LocalNotifications.cancel({ notifications: [{ id: notificationId }] });
        }
      }
    }
    this.isModalOpen = false;
    this.selectedNote = null;
  }

  deleteNote(id: number) {
    this.notes = this.notes.filter(n => n.id !== id);
    this.saveToStorage();
    LocalNotifications.cancel({ notifications: [{ id: Math.floor(id / 1000) }] });
    if (this.isModalOpen) this.isModalOpen = false;
  }

  async shareNote(note: Note) {
    try {
      await Share.share({
        title: note.title || 'Catatan Saya',
        text: `${note.title}\n\n${note.content}`,
        dialogTitle: 'Bagikan Catatan',
      });
    } catch (err) {
      console.log('Share gagal atau dibatalkan');
    }
  }
}