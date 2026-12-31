// node --test tests/contrat-signatures.test.mjs (Node 22.7+)
import test from 'node:test';
import assert from 'node:assert/strict';
import { contractState, matchesContractStatus, sameContractVersion, signatureTime } from '../docs/contrat-signatures.js';

const sent = { contractStatus:'SENT', ownerVisible:true, ownerUid:'o', conciergerieUid:'c' };
const agency = {
  signedByConciergerie:true, conciergerieSignedByUid:'c',
  conciergerieSignedAt:{toDate:()=>new Date('2026-02-14T09:05:00Z')}
};
const owner = {
  signedByOwner:true, ownerSignedByUid:'o',
  ownerSignedAt:{seconds:Date.parse('2026-07-14T22:10:00Z') / 1000}
};

test('Un envoi, une publication et une date de formulaire ne valent pas signature', () => {
  const d = {...sent, ...agency, ownerPublishedAt:agency.conciergerieSignedAt, signatureDate:'2026-02-12'};
  const state = contractState(d);
  assert.equal(state.agency.signed, true);
  assert.equal(state.owner.signed, false);
  assert.equal(state.waiting, true);
  assert.equal(matchesContractStatus(d, 'WAIT_OWNER'), true);
  assert.equal(matchesContractStatus(d, 'SIGNED'), false);
  assert.equal(matchesContractStatus({...d,contractStatus:'DRAFT'}, 'WAIT_OWNER'), true);
  assert.equal(contractState({signatureDate:d.signatureDate}).waiting, false);
});

test('Les deux horodatages sont indépendants et affichés à l’heure de Paris', () => {
  const d = {...sent, ...agency, ...owner};
  assert.match(contractState(d).agency.when,/14\/02\/2026.*10:05/);
  assert.match(contractState(d).owner.when,/15\/07\/2026.*00:10/);
  assert.equal(contractState({...sent,...owner}).both,false);
  assert.equal(matchesContractStatus({...sent,...owner},'WAIT_OWNER'),false);
  for(const contractStatus of ['SENT','SIGNED','DRAFT']){
    assert.equal(matchesContractStatus({...d,contractStatus},'SIGNED'),true);
  }
  assert.equal(contractState({...d,contractStatus:'ARCHIVED'}).status,'ARCHIVED');
  assert.equal(contractState({...sent,contractStatus:'ARCHIVED'}).waiting,false);
});

test('Informations partielles : vérifier plutôt que déduire une signature', () => {
  for (const bad of [{contractStatus:'SIGNED'}, {signedAt:owner.ownerSignedAt},
    {signedByOwner:true}, {signedByOwner:'true'}, {ownerSignedAt:owner.ownerSignedAt},
    {...owner,ownerSignedByUid:'autre'}, {...owner,ownerSignedAt:'invalide'}]) {
    const d={...sent, ...agency, ...bad};
    assert.equal(contractState(d).owner.signed,false);
    assert.equal(matchesContractStatus(d,'CHECK'),true);
    assert.equal(matchesContractStatus(d,'WAIT_OWNER'),false);
  }
  assert.equal(signatureTime(null),'');
  assert.equal(signatureTime('2026-09-11'),'');
  assert.equal(signatureTime('pas-une-date'),'');
});

test('Horodatage inchangé lors de la relecture transactionnelle', () => {
  assert.equal(sameContractVersion({},{}),true);
  assert.equal(sameContractVersion({}, {updatedAt:2}),false);
  assert.equal(sameContractVersion({updatedAt:{isEqual:v=>v?.seconds===1}}, {updatedAt:{seconds:1}}),true);
  assert.equal(sameContractVersion({updatedAt:1}, {updatedAt:2}),false);
});
