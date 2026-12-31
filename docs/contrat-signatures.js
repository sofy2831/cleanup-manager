// Une publication, une date saisie et le statut global ne sont pas des signatures.
const paris = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short'
});

export function signatureTime(value) {
  if (!value) return '';
  if (typeof value !== 'object' && typeof value !== 'string' && typeof value !== 'number') return '';
  if (typeof value === 'string' && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) return '';
  const date = value.toDate?.() ?? (typeof value.seconds === 'number'
    ? new Date(value.seconds * 1000)
    : new Date(value));
  return date instanceof Date && Number.isFinite(date.getTime()) ? paris.format(date) : '';
}

function signature(flag, at, byUid, expectedUid) {
  const when = signatureTime(at);
  if (flag === true && when && byUid && byUid === expectedUid) {
    return { signed: true, check: false, when, label: 'Signé le ' + when };
  }
  if (at || byUid || (flag != null && flag !== false)) {
    return { signed: false, check: true, when: '', label: 'Signature à vérifier' };
  }
  return { signed: false, check: false, when: '', label: 'Non signé' };
}

export function contractState(d) {
  const owner = signature(d.signedByOwner, d.ownerSignedAt, d.ownerSignedByUid, d.ownerUid);
  const agency = signature(d.signedByConciergerie, d.conciergerieSignedAt,
    d.conciergerieSignedByUid, d.conciergerieUid);
  const raw = String(d.contractStatus || 'DRAFT').trim().toUpperCase();
  const archived = raw === 'ARCHIVED';
  const both = owner.signed && agency.signed;
  const check = owner.check || agency.check || (!both && (raw === 'SIGNED' || !!d.signedAt));
  const sent = raw === 'SENT' || d.ownerVisible === true || !!d.sentAt || owner.signed;
  const waiting = sent && !archived && !check && !owner.signed;
  const status = archived ? 'ARCHIVED' : check ? 'CHECK' : both ? 'SIGNED' : sent ? 'SENT' : 'DRAFT';
  const label = {
    ARCHIVED: 'Archivé', CHECK: 'Signatures à vérifier', SIGNED: 'Signé par les deux parties',
    SENT: owner.signed ? 'En attente de la conciergerie' : 'En attente du propriétaire',
    DRAFT: 'Brouillon'
  }[status];
  return { status, label, owner, agency, archived, both, check, waiting };
}

export function matchesContractStatus(d, filter) {
  if (filter === 'ALL') return true;
  const state = contractState(d);
  return filter === 'WAIT_OWNER' ? state.waiting : state.status === filter;
}

export function sameContractVersion(viewed, latest) {
  // Les contrats anciens peuvent ne pas avoir d'horodatage de modification.
  const a = viewed.updatedAt, b = latest.updatedAt;
  return a === b || (a == null && b == null) || (a?.isEqual?.(b) === true);
}
