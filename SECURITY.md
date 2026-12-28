# 安全策略 · SECURITY

## 报告安全问题

如果你发现 XI MOD 或其发布包存在安全漏洞（例如任意文件写入、命令注入、下载校验绕过、更新包伪造风险），请不要直接公开 Issue，优先通过仓库 Security → Report a vulnerability（GitHub 私密报告）或邮件联系维护者，并附上复现步骤与影响范围。

## 范围

- XI MOD 本地服务（`server.js`、`lib/`）与前端（`public/`）
- GitHub Actions 发布流程与 `scripts/build_release.py`
- 更新检查 / 一键更新流程

## 本项目已知安全边界

- 查毒检测调用本机 Windows Defender、ClamAV 或可选的 VirusTotal 哈希查询；没有可用引擎时只做静态风险体检并明确标注「不是安全结论」，不会自动删除 Mod。
- 一键更新只在关闭 App 后由用户手动运行生成的 `apply-update.bat` 完成覆盖，不会在运行中静默替换程序文件；更新包来源为配置的 GitHub Release。
- 从第三方网站下载的修改器/Mod 可能被杀软误报或包含风险，用户应自行判断并在单机模式使用；XI MOD 不绕过反作弊系统。
- 本项目的 `.gitignore` 排除了 `data/`、`.env` 等本机配置；提交 Issue 时请勿附上个人 API Key、Steam 路径或存档内容。