import Phaser from 'phaser';
class Academy extends Phaser.Scene {create(){this.cameras.main.fadeIn(250);this.add.text(30,30,'Star Cadets')}}
new Phaser.Game({type:Phaser.CANVAS,parent:'game',backgroundColor:'#131536',scale:{mode:Phaser.Scale.RESIZE},scene:Academy});
