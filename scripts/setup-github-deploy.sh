#!/usr/bin/env bash
# 클라우드쉘에서 딱 한 번 실행: GitHub(main)가 서버 배포를 대신 할 수 있게 연결합니다. 열쇠 파일은 만들지 않습니다.
set -e
P=seogu-bapsang; PN=$(gcloud projects describe $P --format='value(projectNumber)'); REPO=hkejys9654-tech/seogu-bapsang
SA=github-deploy@$P.iam.gserviceaccount.com
gcloud services enable iamcredentials.googleapis.com sts.googleapis.com --project $P -q
gcloud iam service-accounts describe $SA --project $P >/dev/null 2>&1 || gcloud iam service-accounts create github-deploy --display-name="GitHub 자동 배포" --project $P -q
for R in roles/firebase.admin roles/cloudfunctions.admin roles/run.admin roles/iam.serviceAccountUser roles/artifactregistry.admin roles/cloudscheduler.admin roles/secretmanager.admin roles/serviceusage.serviceUsageConsumer roles/eventarc.admin roles/iam.securityReviewer; do
  gcloud projects add-iam-policy-binding $P --member="serviceAccount:$SA" --role=$R --condition=None -q >/dev/null
done
gcloud iam workload-identity-pools describe github --location=global --project $P >/dev/null 2>&1 || gcloud iam workload-identity-pools create github --location=global --display-name="GitHub" --project $P -q
gcloud iam workload-identity-pools providers describe github --location=global --workload-identity-pool=github --project $P >/dev/null 2>&1 || \
gcloud iam workload-identity-pools providers create-oidc github --location=global --workload-identity-pool=github --project $P -q \
  --issuer-uri=https://token.actions.githubusercontent.com \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
  --attribute-condition="assertion.repository=='$REPO' && assertion.ref=='refs/heads/main'"
gcloud iam service-accounts add-iam-policy-binding $SA --project $P -q --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$PN/locations/global/workloadIdentityPools/github/attribute.repository/$REPO" >/dev/null
echo "자동배포 연결 완료 (프로젝트번호 $PN)"
