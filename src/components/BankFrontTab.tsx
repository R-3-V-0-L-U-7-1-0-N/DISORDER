import React, { useEffect, useState } from 'react';
import {
  BorrowerTierId,
  DefaultLoanAction,
  FrontOperatingMode,
  GameState,
  Lang,
  LendingAccountId,
} from '../engine/types';
import { PlayerLendingOptions } from '../engine/bankingOverhaul';
import { subscribeNestedBack } from '../utils/nativeBridge';
import { BankAccountId, BankTransferModal } from './BankTransferModal';
import { BorrowingHub } from './bank/BorrowingHub';
import { FrontLaundryPanel } from './bank/FrontLaundryPanel';
import { LendingDeskPanel } from './bank/LendingDeskPanel';
import { BankSubView, TreasuryOverview } from './bank/TreasuryOverview';

interface Props {
  state: GameState;
  lang: Lang;
  myActorId?: string;
  onLaunder: (amount: number) => void;
  onUpgradeFront: () => void;
  onDowngradeFront: () => void;
  onUpgradeCargo?: () => void;
  onDowngradeCargo?: () => void;
  onDepositChecking: (amount: number) => void;
  onWithdrawChecking: (amount: number) => void;
  onSetFrontMode?: (mode: FrontOperatingMode) => void;
  onTakeBankCredit?: (
    amount: number,
    termDays: number,
    opts?: { autoCleanFallback?: boolean }
  ) => void;
  onRepayBankCredit?: (id: string, amount: number) => void;
  onRepayBankLien?: (amount: number) => void;
  onRefinanceBankCredit?: (id: string) => void;
  onConsolidateDebt?: (termDays?: number) => void;
  onTakeSwissLombard?: (amount: number, termDays: number) => void;
  onPayDebt?: (amount: number) => void;
  onTakePawnLoan?: (commodityId: string, qty: number, termDays?: number) => void;
  onRepayPawnLoan?: () => void;
  onBorrowSyndicateDon?: (donId: string, amount: number, termDays: number) => void;
  onRepaySyndicateLoan?: (loanId: string, amount?: number) => void;
  onIssuePlayerLoan?: (
    tier: BorrowerTierId,
    amount: number,
    termDays: number,
    interestPct: number,
    opts?: PlayerLendingOptions
  ) => void;
  onResolveDefaultedLoan?: (id: string, action: DefaultLoanAction) => void;
  onRefreshLendingDeals?: () => void;
  onRecallPlayerLoan?: (id: string) => void;
  onFactorPlayerLoan?: (id: string) => void;
  onReroutePlayerLoan?: (id: string, newDest: LendingAccountId) => void;
  onUnlockOffshore: () => void;
  onDepositOffshore: (amount: number) => void;
  onWithdrawOffshore: (amount: number) => void;
  onEmergencyLoan: (amount?: number) => void;
  onStreetHustle: () => void;
  navIntent?: { seq: number; subView?: string; focusEntityId?: string };
}

export const BankFrontTab: React.FC<Props> = React.memo(({
  state,
  lang,
  myActorId = 'player',
  onLaunder,
  onUpgradeFront,
  onDowngradeFront,
  onUpgradeCargo,
  onDowngradeCargo,
  onDepositChecking,
  onWithdrawChecking,
  onSetFrontMode,
  onTakeBankCredit,
  onRepayBankCredit,
  onRepayBankLien,
  onRefinanceBankCredit,
  onConsolidateDebt,
  onTakeSwissLombard,
  onPayDebt,
  onTakePawnLoan,
  onRepayPawnLoan,
  onBorrowSyndicateDon,
  onRepaySyndicateLoan,
  onIssuePlayerLoan,
  onResolveDefaultedLoan,
  onRefreshLendingDeals,
  onRecallPlayerLoan,
  onFactorPlayerLoan,
  onReroutePlayerLoan,
  onUnlockOffshore,
  onDepositOffshore,
  onWithdrawOffshore,
  onEmergencyLoan,
  onStreetHustle,
  navIntent,
}) => {
  const [bankView, setBankView] = useState<BankSubView>('all');
  const [transferModalFrom, setTransferModalFrom] = useState<BankAccountId | null>(null);

  useEffect(() => {
    if (!navIntent) return;
    if (
      navIntent.subView === 'all' ||
      navIntent.subView === 'front_cargo' ||
      navIntent.subView === 'accounts' ||
      navIntent.subView === 'credit_lending'
    ) {
      const target = navIntent.subView;
      const t = window.setTimeout(() => setBankView(target), 0);
      return () => window.clearTimeout(t);
    }
    if (navIntent.focusEntityId) {
      const t = window.setTimeout(() => setBankView('all'), 0);
      return () => window.clearTimeout(t);
    }
  }, [navIntent]);

  useEffect(() => {
    if (transferModalFrom === null) return;
    return subscribeNestedBack(() => setTransferModalFrom(null));
  }, [transferModalFrom]);

  const isCrisis =
    state.gameOver ||
    Boolean(state.activeRaid) ||
    Boolean(state.activeTrial) ||
    Boolean(state.activeMafiaAmbush) ||
    Boolean(state.spectatorMode) ||
    Boolean(state.council?.electionPending);

  const showAccounts = bankView === 'all' || bankView === 'accounts';
  const showFrontCargo = bankView === 'all' || bankView === 'front_cargo';
  const showCreditLending = bankView === 'all' || bankView === 'credit_lending';

  return (
    <div className="space-y-4 text-xs">
      <TreasuryOverview
        state={state}
        lang={lang}
        isCrisis={isCrisis}
        bankView={bankView}
        onChangeBankView={setBankView}
        showAccounts={showAccounts}
        onOpenTransfer={setTransferModalFrom}
        onUnlockOffshore={onUnlockOffshore}
      />

      {showFrontCargo && (
        <FrontLaundryPanel
          state={state}
          lang={lang}
          isCrisis={isCrisis}
          onLaunder={onLaunder}
          onSetFrontMode={onSetFrontMode}
          onUpgradeFront={onUpgradeFront}
          onDowngradeFront={onDowngradeFront}
          onUpgradeCargo={onUpgradeCargo}
          onDowngradeCargo={onDowngradeCargo}
        />
      )}

      {showCreditLending && (
        <>
          <BorrowingHub
            state={state}
            lang={lang}
            myActorId={myActorId}
            isCrisis={isCrisis}
            onTakeBankCredit={onTakeBankCredit}
            onRepayBankCredit={onRepayBankCredit}
            onRepayBankLien={onRepayBankLien}
            onRefinanceBankCredit={onRefinanceBankCredit}
            onConsolidateDebt={onConsolidateDebt}
            onTakeSwissLombard={onTakeSwissLombard}
            onPayDebt={onPayDebt}
            onEmergencyLoan={onEmergencyLoan}
            onStreetHustle={onStreetHustle}
            onTakePawnLoan={onTakePawnLoan}
            onRepayPawnLoan={onRepayPawnLoan}
            onBorrowSyndicateDon={onBorrowSyndicateDon}
            onRepaySyndicateLoan={onRepaySyndicateLoan}
          />

          <LendingDeskPanel
            state={state}
            lang={lang}
            isCrisis={isCrisis}
            onIssuePlayerLoan={onIssuePlayerLoan}
            onResolveDefaultedLoan={onResolveDefaultedLoan}
            onRefreshLendingDeals={onRefreshLendingDeals}
            onRecallPlayerLoan={onRecallPlayerLoan}
            onFactorPlayerLoan={onFactorPlayerLoan}
            onReroutePlayerLoan={onReroutePlayerLoan}
          />
        </>
      )}

      {transferModalFrom !== null && (
        <BankTransferModal
          open={true}
          initialFrom={transferModalFrom}
          state={state}
          lang={lang}
          onClose={() => setTransferModalFrom(null)}
          onDepositChecking={onDepositChecking}
          onWithdrawChecking={onWithdrawChecking}
          onDepositOffshore={onDepositOffshore}
          onWithdrawOffshore={onWithdrawOffshore}
        />
      )}
    </div>
  );
});
