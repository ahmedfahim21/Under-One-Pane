import { liftGravity, liftJumpTime } from '../campaign/rooftops/freight-machines.ts';
import { newPearWall, pears, rungSpacing } from '../campaign/rooftops/pear-wall.ts';
import { newFerry } from '../campaign/rooftops/pollinator-ferry.ts';
import { isRoom, roomTotals } from '../campaign/rooftops/machine-room.ts';
import { newDelivery } from '../campaign/shutter/delivery.ts';
import { newDistrict, stageCount, work } from '../campaign/rooftops/traversal.ts';
import type { CampaignSession } from '../campaign/session.ts';
const saveKey = 'stormglass.workshop.v1';
export function checkpointStore(
  snapshot: () => CampaignSession,
  storage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = () => localStorage,
) {
  let storageProblem = '';
  function readCheckpoint(): CampaignSession | null {
    try {
      const raw = storage().getItem(saveKey);
      if (!raw) return null;
      const saved = JSON.parse(raw) as CampaignSession;
      if (
        !['bridge', 'cart', 'shutter'].includes(saved.chapter) ||
        saved.passage?.chapter !== saved.chapter ||
        !saved.state?.seed ||
        !saved.cart?.fan ||
        !saved.shutter?.seed
      )
        throw new Error('Unrecognized Under One Pane checkpoint');
      if (!saved.passage.district) {
        saved.passage.district = newDistrict();
        if (saved.passage.won) {
          saved.passage.district.stage = stageCount;
          saved.passage.district.workshopComplete = true;
        }
      }
      saved.delivery ??= newDelivery();
      saved.shutter.leafTime ??= 1;
      saved.cart.growthTime ??= saved.cart.planted.map(() => 1);
      saved.cart.mounts ??= [
        { leg: 0, side: 1, hop: 0 },
        { leg: 0, side: 1, hop: 0 },
      ];
      const district = saved.passage.district;
      district.retryHint ??= 0;
      const oldOrchard = !district.room?.orchard,
        oldFerry = !district.room?.ferry;
      const legacy = district.state;
      if (!district.room) {
        district.room = newDistrict().room;
        const kind = work(saved.chapter, district.stage)?.kind;
        if (isRoom(kind)) {
          district.state = [];
          district.message = '';
          if (district.releaseIn > 0) district.room[kind].done = roomTotals[kind];
        }
      }
      if (oldOrchard || oldFerry) {
        district.room.orchard ??= newPearWall();
        district.room.ferry ??= newFerry();
        if (saved.chapter === 'bridge' && (district.stage === 1 || district.stage === 5)) {
          if (district.stage === 1 && oldOrchard && district.releaseIn > 0) {
            district.room.orchard.done = pears.length;
            district.room.orchard.packed = (1 << pears.length) - 1;
          }
          if (
            district.stage === 5 &&
            oldFerry &&
            legacy.length === 4 &&
            legacy.every((v) => v === 0 || v === 1)
          ) {
            const ferry = district.room.ferry;
            ferry.bank = legacy[0];
            ferry.banks = legacy.slice(1);
            ferry.done = ferry.banks.reduce((a, b) => a + b, 0);
            if (ferry.done === 3 && !district.releaseIn) district.releaseIn = 1.06;
          }
          district.state = [];
          district.message = '';
        }
      }
      const orchard = district.room.orchard,
        ferry = district.room.ferry;
      orchard.rung ??= Math.round(orchard.height / rungSpacing);
      orchard.pushSpeed ??= 0;
      orchard.rollSpeed ??= 0;
      ferry.sideSpeed ??= 0;
      ferry.yaw ??= 0;
      ferry.gangway ??= 0;
      ferry.quayX ??= ferry.porter;
      ferry.berthOffset ??= 0;
      ferry.contact ??= false;
      const lift = district.room.gears;
      const elapsed = liftJumpTime - lift.flight;
      const velocity = (lift.endY - lift.startY) / liftJumpTime + (liftGravity * liftJumpTime) / 2;
      lift.riderY ??= lift.flight
        ? lift.startY + velocity * elapsed - 0.5 * liftGravity * elapsed ** 2
        : lift.height;
      lift.riderV ??= lift.flight ? velocity - liftGravity * elapsed : 0;
      if (district.room.iris.missedRow === undefined) {
        district.room.iris.missedRow = 0;
        district.room.iris.recoil = 0; // Older saves already placed both riders back at the landing.
      }
      district.room.bells.exchange ??= 0;
      if (!district.mirror) {
        const fresh = newDistrict();
        district.mirror = fresh.mirror;
        if (saved.chapter === 'bridge' && district.stage === 3) {
          district.people = fresh.people;
          district.state = [];
          district.releaseIn = 0;
          district.belay = 0;
        }
      }
      saved.passage.district.releaseIn ??= 0;
      district.field.moth.sampledAt ??= -10;
      district.field.moth.folded ??= false;
      district.field.moth.altitude ??= 2.85;
      district.field.moth.landed ??= false;
      const { rail, music } = saved.passage.district.field;
      rail.tripped ??= false;
      rail.recoil ??= 0;
      music.selection ??= [...music.keys];
      music.missing ??= [0, 0];
      for (const p of saved.passage.district.people) {
        p.broken ??= {};
        p.z ??= 0;
        p.heading ??= (p.face * Math.PI) / 2;
        p.moving ??= false;
      }
      return saved;
    } catch (error) {
      console.warn('Under One Pane could not read its checkpoint', error);
      storageProblem = 'Checkpoint unavailable on this browser.';
      return null;
    }
  }

  function saveCheckpoint(clear = false) {
    try {
      if (clear) storage().removeItem(saveKey);
      else storage().setItem(saveKey, JSON.stringify(snapshot()));
    } catch (error) {
      console.warn('Under One Pane could not save the checkpoint', error);
      storageProblem = 'This browser could not save your checkpoint.';
    }
  }
  return { readCheckpoint, saveCheckpoint, problem: () => storageProblem };
}
