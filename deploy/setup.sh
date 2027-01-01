#!/usr/bin/env bash
# Prepares a Google Cloud project for Langlify. Run it once in Cloud Shell:
#   bash deploy/setup.sh <project id>
# It can be run again: what exists already is kept. Secrets are typed in and never shown.
set -euo pipefail

PROJECT="${1:?Write the id of the project: bash deploy/setup.sh langlify}"
REGION=europe-west1
# The numbers of github.com/l1ghbe/langlify. A name can be taken over by somebody else, a number not.
REPOSITORY_ID=1507071831
OWNER_ID=68828556

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
g() { gcloud --project "$PROJECT" --quiet "$@"; }
exists() { "$@" >/dev/null 2>&1; }

NUMBER=$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')
APP="langlify-app@$PROJECT.iam.gserviceaccount.com"
DEPLOY="langlify-deploy@$PROJECT.iam.gserviceaccount.com"

say "1/6 Services of Google (a minute or two)"
g services enable run.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com \
  iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com \
  cloudresourcemanager.googleapis.com billingbudgets.googleapis.com

say "2/6 A place for images"
exists g artifacts repositories describe langlify --location "$REGION" ||
  g artifacts repositories create langlify --location "$REGION" --repository-format docker
# Old images would slowly become a bill.
g artifacts repositories set-cleanup-policies langlify --location "$REGION" \
  --policy "$(dirname "$0")/cleanup.json" --no-dry-run >/dev/null

say "3/6 Two accounts for programs"
for name in langlify-app langlify-deploy; do
  exists g iam service-accounts describe "$name@$PROJECT.iam.gserviceaccount.com" ||
    g iam service-accounts create "$name"
done
# A new account is not seen everywhere at once.
sleep 15
# The one that deploys may change Cloud Run, add images and start the app as the app account.
g projects add-iam-policy-binding "$PROJECT" --condition None \
  --member "serviceAccount:$DEPLOY" --role roles/run.developer >/dev/null
g artifacts repositories add-iam-policy-binding langlify --location "$REGION" \
  --member "serviceAccount:$DEPLOY" --role roles/artifactregistry.writer >/dev/null
g iam service-accounts add-iam-policy-binding "$APP" \
  --member "serviceAccount:$DEPLOY" --role roles/iam.serviceAccountUser >/dev/null

say "4/6 Trust in GitHub, without a key"
exists g iam workload-identity-pools describe github --location global ||
  g iam workload-identity-pools create github --location global
# Only this repository and only its main branch: a pull request cannot deploy.
CONDITION="assertion.repository_id == '$REPOSITORY_ID' && assertion.repository_owner_id == '$OWNER_ID' && assertion.ref == 'refs/heads/main'"
MAPPING="google.subject=assertion.sub,attribute.repository_id=assertion.repository_id"
if exists g iam workload-identity-pools providers describe langlify --location global --workload-identity-pool github; then
  ACTION=update-oidc
else
  ACTION=create-oidc
fi
g iam workload-identity-pools providers "$ACTION" langlify --location global \
  --workload-identity-pool github --issuer-uri https://token.actions.githubusercontent.com \
  --attribute-mapping "$MAPPING" --attribute-condition "$CONDITION"
g iam service-accounts add-iam-policy-binding "$DEPLOY" --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/$NUMBER/locations/global/workloadIdentityPools/github/attribute.repository_id/$REPOSITORY_ID" >/dev/null

say "5/6 Secrets (nothing is shown while you paste)"
keep() {
  exists g secrets describe "$1" || g secrets create "$1" --replication-policy automatic
  printf '%s' "$2" | g secrets versions add "$1" --data-file=- >/dev/null
}
has() { exists g secrets versions describe latest --secret "$1"; }
ask() {
  local name=$1 question=$2 pattern=$3 value
  if has "$name"; then echo "$name: already here, kept"; return; fi
  while true; do
    read -rsp "$question: " value; echo
    # Pasting often brings a space or quotes along.
    value=$(printf '%s' "$value" | tr -d "[:space:]'\"")
    value=${value#psql}
    [[ $value =~ $pattern ]] && break
    echo "This does not look right, try again."
  done
  keep "$name" "$value"
}
ask database-url "Neon connection string, postgresql://..." '^postgres(ql)?://.+@.+/.+'
ask google-client-secret "Google Client secret, GOCSPX-..." '^GOCSPX-.+'
has jwt-secret || keep jwt-secret "$(openssl rand -base64 48 | tr -d '\n')"
for name in database-url google-client-secret jwt-secret; do
  g secrets add-iam-policy-binding "$name" \
    --member "serviceAccount:$APP" --role roles/secretmanager.secretAccessor >/dev/null
done

say "6/6 The address, and a letter if something starts to cost money"
# An empty page for now. It is open to everybody from here, so the deploying account needs no right
# to open anything.
exists g run services describe langlify --region "$REGION" ||
  g run deploy langlify --region "$REGION" --image us-docker.pkg.dev/cloudrun/container/hello \
    --service-account "$APP" --allow-unauthenticated --max-instances 1
BILLING=$(gcloud billing projects describe "$PROJECT" --format='value(billingAccountName.basename())')
if gcloud billing budgets list --billing-account "$BILLING" --format='value(displayName)' 2>/dev/null | grep -qx langlify; then
  echo "The budget is already here."
else
  # Credits are left out: the letter comes when something costs money, even if credits pay for it.
  gcloud billing budgets create --billing-account "$BILLING" --display-name langlify \
    --budget-amount 20 --filter-projects "projects/$PROJECT" \
    --credit-types-treatment exclude-all-credits \
    --threshold-rule percent=0.25 --threshold-rule percent=1.0 >/dev/null ||
    echo "The budget was not created. Add it by hand: console.cloud.google.com/billing/budgets"
fi

HOST="langlify-$NUMBER.$REGION.run.app"
say "Done. Add this address in Google Auth Platform, Clients, Authorized redirect URIs:"
echo "https://$HOST/api/auth/google/callback"
say "After the next merge the app will be here:"
echo "https://$HOST"
