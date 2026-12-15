import Phaser from 'phaser';
import { CREATURE_MAP } from '../../data/creatures';

export class FollowerController {
  private sprite?: Phaser.GameObjects.Sprite;
  private emoteText?: Phaser.GameObjects.Text;
  private currentKey: string | null = null;
  private trail: { x: number; y: number }[] = [];
  private idleTick = 0;

  sync(
    scene: Phaser.Scene,
    speciesId: string | undefined,
    visible: boolean,
    playerX: number,
    playerY: number
  ): void {
    const nextKey = visible && speciesId ? CREATURE_MAP[speciesId]?.spriteKey ?? null : null;
    if (nextKey === this.currentKey && (!nextKey || this.sprite?.active)) return;

    this.destroy();
    this.currentKey = nextKey;
    if (!nextKey) return;

    this.sprite = scene.add
      .sprite(playerX - 14, playerY + 2, nextKey, 0)
      .setScale(0.56)
      .setOrigin(0.5, 0.78)
      .setDepth(playerY - 1);
    this.sprite.play(`${nextKey}_idle`);

    this.emoteText = scene.add
      .text(playerX, playerY - 22, '♥', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#fb7185',
      })
      .setDepth(460)
      .setVisible(false);

    this.trail = [{ x: playerX - 14, y: playerY + 2 }];
  }

  update(
    playerX: number,
    playerY: number,
    playerMoving: boolean,
    delta: number
  ): void {
    if (!this.sprite || !this.currentKey) return;

    if (playerMoving) {
      this.trail.unshift({ x: playerX, y: playerY });
      if (this.trail.length > 14) this.trail.pop();
      const target = this.trail[Math.min(10, this.trail.length - 1)];
      const dist = Math.hypot(target.x - this.sprite.x, target.y - this.sprite.y);

      // Safe reposition if separated by door/portal
      if (dist > 96) {
        this.sprite.setPosition(playerX - 14, playerY);
      } else {
        this.sprite.x = Phaser.Math.Linear(this.sprite.x, target.x, 0.28);
        this.sprite.y = Phaser.Math.Linear(this.sprite.y, target.y, 0.28);
      }

      this.sprite.setFlipX(playerX < this.sprite.x);
      this.sprite.setDepth(this.sprite.y - 1);
      if (this.sprite.anims.currentAnim?.key !== `${this.currentKey}_walk`) {
        this.sprite.play(`${this.currentKey}_walk`, true);
      }
      this.idleTick = 0;
      this.emoteText?.setVisible(false);
    } else {
      if (this.sprite.anims.currentAnim?.key !== `${this.currentKey}_idle`) {
        this.sprite.play(`${this.currentKey}_idle`, true);
      }
      this.idleTick += delta;
      if (this.idleTick > 4500 && this.emoteText) {
        this.emoteText.setPosition(this.sprite.x - 4, this.sprite.y - 20).setVisible(true);
        if (this.idleTick > 5700) {
          this.idleTick = 0;
          this.emoteText.setVisible(false);
        }
      }
    }
  }

  destroy(): void {
    this.sprite?.destroy();
    this.emoteText?.destroy();
    this.sprite = undefined;
    this.emoteText = undefined;
    this.currentKey = null;
  }
}
