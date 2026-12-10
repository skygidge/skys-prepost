import React from 'react'
import { CornerBrackets, HudBtn, Kicker } from '../components/ui.jsx'

export default function CreditSplash({openHistory}) {
  return <main className="credit-splash">
    <section className="credit-panel" aria-labelledby="credit-title">
      <CornerBrackets />
      <Kicker color="var(--ice)">PREPOST · ANALYSIS OFFLINE</Kicker>
      <div role="alert">
        <h1 id="credit-title">YOU SPENT ALL OF SKY'S TOKENS</h1>
        <p>PrePost can't run checks until Sky tops up the account.</p>
      </div>
      <HudBtn onClick={openHistory}>Back to History</HudBtn>
    </section>
  </main>
}
