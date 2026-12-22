import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LawEnforcementTab } from '../../components/LawEnforcementTab';
import { TrialModal } from '../../components/TrialModal';
import { normalizeGangState } from '../../data/upgrades';
import { hydrateSavedState } from '../../utils/saveManager';
import { applyKompromatInTrial, deployCourtFallGuy, intimidateTrialWitness } from '../combat';
import { initiateLegalCase } from '../combatCore';
import { advanceDays, createInitialState } from '../turnProcessor';
import { GameState } from '../types';
import {
  acquireCleanIdentity,
  activatePortGreenlane,
  activatePrecinctPayroll,
  executeIdentityPurge,
  getAgencyCaseStage,
  getLawOpStingRisk,
  isPortGreenlaneActive,
  isPrecinctPayrollActive,
  isWantedNoFlyActive,
  normalizeWantedState,
} from '../wanted';

const noop = () => {};

describe('v6.0.3 — Law 4.0 Realism, City Jurisdiction, 4-Stage Case Pipeline, Courtroom Tactics & Grand Symmetry', () => {
  it('1. Precinct Payroll & Port Greenlane are strictly city-scoped & persist through save hydration', () => {
    const base = createInitialState('90d', 60301, 'medium', 'domination');
    const inMiami: GameState = {
      ...base,
      day: 10,
      cityId: 'miami',
      dirtyCash: 300_000,
      wanted: {
        ...normalizeWantedState(base.wanted),
        compromisedOfficials: [
          { agency: 'local_pd', untilDay: 30, strength: 0.3, exposure: 10, savesCount: 0 },
          { agency: 'customs_dea', untilDay: 30, strength: 0.3, exposure: 10, savesCount: 0 },
        ],
      },
    };

    const withPayroll = activatePrecinctPayroll(inMiami);
    expect(isPrecinctPayrollActive(withPayroll, 'miami')).toBe(true);
    expect(isPrecinctPayrollActive(withPayroll, 'tokyo')).toBe(false);

    const withGreenlane = activatePortGreenlane({ ...withPayroll, day: 14 });
    expect(isPortGreenlaneActive(withGreenlane, 'miami')).toBe(true);
    expect(isPortGreenlaneActive(withGreenlane, 'tokyo')).toBe(false);

    const hydrated = hydrateSavedState(JSON.parse(JSON.stringify(withGreenlane)));
    expect(isPrecinctPayrollActive(hydrated, 'miami')).toBe(true);
    expect(isPrecinctPayrollActive(hydrated, 'tokyo')).toBe(false);
    expect(isPortGreenlaneActive(hydrated, 'miami')).toBe(true);
    expect(isPortGreenlaneActive(hydrated, 'tokyo')).toBe(false);
  });

  it('2. 4-Stage Agency Case Pipeline drives Courtroom caseStrength, Wiretap evidence, Interpol No-Fly & Indictment Raids', () => {
    expect(getAgencyCaseStage(15).stage).toBe('monitoring');
    expect(getAgencyCaseStage(55).stage).toBe('active');
    expect(getAgencyCaseStage(80).stage).toBe('warrant');
    expect(getAgencyCaseStage(96).stage).toBe('indictment');

    const base = createInitialState('90d', 60302, 'medium', 'domination');
    const cleanTrial = initiateLegalCase(base, base.prngState, 'fbi', 'Test', 'Test', 'player').nextState;
    const heavyEvidence: GameState = {
      ...base,
      wanted: {
        ...normalizeWantedState(base.wanted),
        agencyCases: { local_pd: 20, customs_dea: 20, fbi: 90, interpol: 96 },
        activeWiretaps: { fbi: { plantedDay: 1, detected: true } },
      },
    };
    const heavyTrial = initiateLegalCase(heavyEvidence, heavyEvidence.prngState, 'fbi', 'Test', 'Test', 'player').nextState;
    expect(heavyTrial.activeTrial!.caseStrength).toBeGreaterThan(cleanTrial.activeTrial!.caseStrength + 15);

    expect(isWantedNoFlyActive(heavyEvidence)).toBe(true);
    const cleared = acquireCleanIdentity({ ...heavyEvidence, dirtyCash: 250_000 });
    expect(isWantedNoFlyActive(cleared)).toBe(false);
  });

  it('3. IA Sting risk hits blind bribes & Identity Purge enforces dedicated 15d cooldown + Godfather legitimacy hit', () => {
    const base = createInitialState('90d', 60303, 'hard', 'domination');
    const blindHighCase: GameState = {
      ...base,
      day: 12,
      dirtyCash: 400_000,
      council: { ...base.council, godfatherId: 'player', legitimacy: 70 },
      wanted: {
        ...normalizeWantedState(base.wanted),
        points: 700,
        identified: true,
        agencyCases: { local_pd: 85, customs_dea: 80, fbi: 75, interpol: 40 },
      },
    };
    expect(getLawOpStingRisk(blindHighCase, 'precinct_payroll')).toBeGreaterThan(15);

    let stungObserved = false;
    for (let seed = 1; seed <= 40; seed++) {
      const res = activatePrecinctPayroll({ ...blindHighCase, prngState: seed * 1009 });
      if ((res.wanted?.agencyCases?.local_pd ?? 0) > (blindHighCase.wanted?.agencyCases?.local_pd ?? 0)) {
        stungObserved = true;
        break;
      }
    }
    expect(stungObserved).toBe(true);

    const purged = executeIdentityPurge(blindHighCase);
    expect(purged.wanted!.identityPurgeCooldownUntil).toBe(blindHighCase.day + 15);
    expect(purged.council.legitimacy).toBe(55);
    expect(executeIdentityPurge({ ...purged, day: purged.day + 7 })).toEqual({ ...purged, day: purged.day + 7 });
  });

  it('4. Courtroom Tactics (Witness Intimidation & Fall Guy) + UI rendering + Scheduled Warrant Raid execution', () => {
    const base = createInitialState('90d', 60304, 'medium', 'domination');
    const inTrial: GameState = {
      ...base,
      day: 15,
      dirtyCash: 200_000,
      gang: normalizeGangState({
        ...base.gang,
        loyalty: 80,
        runnerUnits: { mules: 2, couriers: 0, lieutenants: 0, capos: 0 },
        combatUnits: { soldiers: 4, sicarios: 0, militia: 0, specops: 0 },
      }),
      activeTrial: {
        agency: 'fbi',
        caseStrength: 75,
        bailCost: 20_000,
        pleaFine: 60_000,
        defenseLegalFee: 25_000,
        acquittalChance: 25,
        defenseWinChance: 30,
        seizedCargoValue: 0,
        seizedDirtyCash: 0,
        reasonAr: 'قضية',
        reasonEn: 'Federal Trial',
      },
    };

    const withFallGuy = deployCourtFallGuy(inTrial);
    expect(withFallGuy.activeTrial!.fallGuyDeployed).toBe(true);
    expect(withFallGuy.activeTrial!.caseStrength).toBe(59);
    expect(withFallGuy.activeTrial!.pleaFine).toBe(Math.round(60_000 * 0.65));
    expect(withFallGuy.gang.loyalty).toBe(62);

    const afterWitness = intimidateTrialWitness(withFallGuy, 'player');
    expect(afterWitness.activeTrial!.witnessIntimidated).toBe(true);
    expect(afterWitness.activeTrial!.caseStrength).not.toBe(withFallGuy.activeTrial!.caseStrength);

    const trialHtml = renderToStaticMarkup(
      <TrialModal
        state={inTrial}
        lang="en"
        onChoice={noop}
        onUseKompromat={noop}
        onIntimidateWitness={noop}
        onCourtFallGuy={noop}
      />
    );
    expect(trialHtml).toContain('data-trial-tactics="true"');
    expect(trialHtml).toContain('data-trial-witness-btn="true"');
    expect(trialHtml).toContain('data-trial-fallguy-btn="true"');

    const lawHtml = renderToStaticMarkup(
      <LawEnforcementTab
        state={inTrial}
        lang="en"
        onBuyLawPerk={noop}
        onGatherIntel={noop}
        onBlackmail={noop}
        onDirectThreat={noop}
        onActivatePrecinctPayroll={noop}
        onActivatePortGreenlane={noop}
      />
    );
    expect(lawHtml).toContain('data-agency-case-stage=');

    const warrantDue: GameState = {
      ...base,
      day: 10,
      cityId: 'bronx',
      heat: 10,
      wanted: {
        ...normalizeWantedState(base.wanted),
        activeRaidTipoff: {
          agency: 'fbi',
          cityId: 'bronx',
          scheduledDay: 11,
          moleCodenameAr: 'شبح',
          moleCodenameEn: 'Ghost',
        },
      },
    };
    const nextDay = advanceDays(warrantDue, 1);
    expect(nextDay.activeRaid?.agency).toBe('fbi');
    expect(nextDay.wanted?.activeRaidTipoff).toBeNull();
    expect(typeof applyKompromatInTrial).toBe('function');
  });
});
