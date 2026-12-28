// Sélection des cibles du monde ; aucune dépendance à Phaser.
const DIRECTIONS = {
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 }
};

export class InteractionSystem {
    constructor(player, range = 96) {
        this.player = player;
        this.range = range;
    }

    distanceTo(target) {
        return Math.hypot(target.x - this.player.x, target.y - this.player.y);
    }

    isWithinRange(target) {
        return target !== null && this.distanceTo(target) <= this.range;
    }

    selectTarget(targets, facing) {
        const direction = DIRECTIONS[facing];
        const candidates = targets
            .filter(target => this.isWithinRange(target))
            .map(target => ({
                target,
                distance: this.distanceTo(target),
                inFront: (target.x - this.player.x) * direction.x
                    + (target.y - this.player.y) * direction.y > 0
            }));

        candidates.sort((a, b) => Number(b.inFront) - Number(a.inFront)
            || a.distance - b.distance);

        return candidates[0]?.target ?? null;
    }
}
