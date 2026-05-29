import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { FormsModule } from '@angular/forms';
import { HomePage } from './home.page';

import { HomePageRoutingModule } from './home-routing.module';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    // MODIFIKASI DI SINI BOSS:
    IonicModule.forRoot({
      animated: false,      // Matiin animasi geser-geser
      rippleEffect: false   // Matiin efek klik tombol (ombak) biar makin responsif
    }),
    HomePageRoutingModule
  ],
  declarations: []
})
export class HomePageModule {}