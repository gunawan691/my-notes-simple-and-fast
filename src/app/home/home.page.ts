import { Component, OnInit } from '@angular/core';
import { IonicModule, AlertController } from '@ionic/angular';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

// IMPORT PLUGIN
import { LocalNotifications, ActionPerformed } from '@capacitor/local-notifications';
import { App } from '@capacitor/app';
import { Share } from '@capacitor/share'; 

interface Note {
  id: number;
  title: string;
  content: string;
  createdAt: number;
  reminder?: string; 
  isPinned?: boolean; 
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
    
    setInterval(() => {
      this.autoRefreshNotes();
    }, 60000);

    LocalNotifications.addListener('localNotificationActionPerformed', (notification: ActionPerformed) => {
      const noteIdFromNotif = notification.notification.extra?.noteId;
      if (noteIdFromNotif) {
        const noteToOpen = this.notes.find(n => n.id === noteIdFromNotif);
        if (noteToOpen) {
          this.openNote(noteToOpen);
        }
      }
    });

    App.addListener('backButton', async () => {
      if (this.isModalOpen) {
        await this.closeAndSave();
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

    //this.mintaIzinAplikasi();
  }

  async mintaIzinAplikasi() {
    try {
      const statusNotif = await LocalNotifications.checkPermissions();

      console.log('Notification Permission:', statusNotif);

      if (statusNotif.display !== 'granted') {
      const result = await LocalNotifications.requestPermissions();
      console.log('Permission Result:', result);
    }

      await LocalNotifications.createChannel({
        id: 'notes_alarm',
        name: 'Pengingat Catatan',
        importance: 5,
        description: 'Channel pengingat catatan',
        visibility: 1,
        vibration: true
      });
    } catch (e: any) {
      console.error(e);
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
    this.notes.sort((a, b) => {
      const pinA = a.isPinned ? 1 : 0;
      const pinB = b.isPinned ? 1 : 0;
      if (pinA !== pinB) return pinB - pinA;
      return b.createdAt - a.createdAt;
    });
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

  togglePin(note: Note, event?: Event) {
    if (event) {
      event.stopPropagation(); 
    }
    
    note.isPinned = !note.isPinned;
    
    if (this.selectedNote && this.selectedNote.id === note.id) {
      this.selectedNote.isPinned = note.isPinned;
    }

    const index = this.notes.findIndex(n => n.id === note.id);
    if (index !== -1) {
      this.notes[index].isPinned = note.isPinned;
      this.saveToStorage(); 
      this.notes = [...this.notes]; 
    }
  }

  addNewNote() {
    const newNote: Note = { 
      id: Date.now(), 
      title: '', 
      content: '',
      createdAt: Date.now(),
      isPinned: false
    };
    this.openNote(newNote);
  }

  openNote(note: Note) {
    this.selectedNote = { ...note }; 
    this.isModalOpen = true;
  }

  async scheduleNotification(note: Note) {
    if (!note.reminder) return;
    const alarmDate = new Date(note.reminder);

    console.log('Reminder Date:', note.reminder);
    console.log('Alarm Date:', alarmDate);
    console.log('Current Date:', new Date());

    if (alarmDate <= new Date()) {
      console.log('Reminder dibatalkan karena waktu sudah lewat');
      return;
}

    const notificationId = note.id % 2147483647;
    await LocalNotifications.cancel({ notifications: [{ id: notificationId }] });

    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            title: `⏰ Pengingat: ${note.title || 'Catatan Baru'}`,
            body: note.content || 'Klik untuk lihat detailnya!',
            id: notificationId,
            schedule: { at: alarmDate },
            channelId: 'notes_alarm',
            sound: 'default',
            extra: { noteId: note.id }
          }
        ]
      });

      const pending = await LocalNotifications.getPending();
      console.log('Pending Notifications:', pending);

    } catch (err) {
      console.error('Schedule Error:', err);
    }
  }

  async removeReminder() {
    if (this.selectedNote) {
     const notificationId = this.selectedNote.id % 2147483647;
      await LocalNotifications.cancel({ notifications: [{ id: notificationId }] });
      this.selectedNote.reminder = undefined;
    }
  }

  // 🛠️ LOGIKA VALIDASI PERINGATAN KETAT DI SINI BOS
  async closeAndSave() {
    if (this.selectedNote) {
      const trimmedTitle = (this.selectedNote.title || '').trim();
      const trimmedContent = (this.selectedNote.content || '').trim();

      // Skenario 1: Jika dua-duanya kosong total, langsung tutup tanpa simpan apa-apa
      if (!trimmedTitle && !trimmedContent) {
        this.notes = this.notes.filter(n => n.id !== this.selectedNote!.id);
        this.saveToStorage();
        this.isModalOpen = false;
        this.selectedNote = null;
        return;
      }

      // Skenario 2: Jika judul belum diisi tapi catatan sudah ada isi
      if (!trimmedTitle && trimmedContent) {
        const alert = await this.alertController.create({
          header: 'Judul Kosong',
          message: 'Tolong isi judul catatan Anda terlebih dahulu.',
          buttons: ['OK']
        });
        await alert.present();
        return; // Menghentikan proses simpan agar modal tetap terbuka
      }

      // Skenario 3: Jika judul sudah diisi tapi catatan/konten masih kosong
      if (trimmedTitle && !trimmedContent) {
        const alert = await this.alertController.create({
          header: 'Catatan Kosong',
          message: 'Tolong isi konten catatan Anda terlebih dahulu.',
          buttons: ['OK']
        });
        await alert.present();
        return; // Menghentikan proses simpan agar modal tetap terbuka
      }

      // Skenario Sukses: Dua-duanya terisi lengkap, simpan aman terkendali!
      this.selectedNote.title = trimmedTitle;
      this.selectedNote.content = trimmedContent;

      const index = this.notes.findIndex(n => n.id === this.selectedNote!.id);
      if (index !== -1) {
        this.notes[index] = { ...this.selectedNote };
      } else {
        this.notes.push({ ...this.selectedNote });
      }
      
      this.saveToStorage(); 
      this.notes = [...this.notes]; 
      
      if (this.selectedNote.reminder) {
        await this.scheduleNotification(this.selectedNote);
      } else {
        const notificationId = this.selectedNote.id % 2147483647;
        await LocalNotifications.cancel({ notifications: [{ id: notificationId }] });
      }
    }
    
    this.isModalOpen = false;
    this.selectedNote = null;
  }

  deleteNote(id: number) {
    this.notes = this.notes.filter(n => n.id !== id);
    this.saveToStorage();
    LocalNotifications.cancel({ notifications: [{ id: id % 2147483647 }] });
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