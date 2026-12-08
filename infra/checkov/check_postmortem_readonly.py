from checkov.common.models.enums import CheckCategories, CheckResult
from checkov.kubernetes.checks.resource.base_container_check import BaseK8sContainerCheck


class PostmortemReadOnly(BaseK8sContainerCheck):
    def __init__(self):
        super().__init__(
            name="Post-mortem export volume must be read-only",
            id="CKV_INCMD_001",
            categories=[CheckCategories.GENERAL_SECURITY],
        )

    def scan_container_conf(self, metadata, conf):
        self.evaluated_container_keys = ["volumeMounts"]

        mounts = conf.get("volumeMounts", [])

        for mount in mounts:
            if "postmortem" in mount.get("mountPath", "").lower():
                if mount.get("readOnly") is not True:
                    return CheckResult.FAILED

        return CheckResult.PASSED


check = PostmortemReadOnly()
