
import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { Sidebar } from '../../shared/sidebar/sidebar';
import { Header } from '../../shared/header/header';

@Component({
    selector: 'app-coordinador-layout',

    imports: [
        Sidebar,
        Header,
        RouterOutlet
    ],

    templateUrl: './coordinador-layout.html',
    styleUrl: './coordinador-layout.css'
})

export class CoordinadorLayout {

}
