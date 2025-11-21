import { Component } from '@angular/core';
import { TreeDemoComponent } from './tree-demo/tree-demo.component';

@Component({
  selector: 'app-root',
  imports: [TreeDemoComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
}
