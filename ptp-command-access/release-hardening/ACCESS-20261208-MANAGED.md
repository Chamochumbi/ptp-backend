# Centro de Comando: acesso corrigido e verificado

Em 08/12/2026 às 21:27 (America/Sao_Paulo), o teste no navegador reutilizou a sessão autenticada da plataforma e abriu /admin360.html sem novo login e sem acessar o painel administrativo Wix. A interface confirmou 21 de 21 fontes consultadas, todas conectadas, com 1 perfil cadastrado e as demais coleções vazias no momento da consulta. Nenhuma base foi apagada ou semeada.

## Implementação publicada

O frontend existente (73 arquivos) foi preservado; somente ptp_command_api.js passa a chamar /api/command/ no mesmo domínio. O projeto foi envolvido em runtime Astro gerenciado com endpoint server-side. O handler original verifica ID, email, email confirmado e status APPROVED no provedor em cada requisição. Após autorização, auth.elevate(items.query) lê apenas as 21 coleções fixas do painel, com paginação limitada. Não é mais necessária a WIX_API_KEY ausente no serviço Render para esse fluxo. Nenhuma permissão de CMS foi tornada pública.

Código completo e lockfile persistidos no Code Store do site, revisão dd6ac82f656d383dbd88ee9d94406091a8518f16. Deployment 2dc5c5c9-cc74-4863-a7d0-28c274a4f5a7. Base anterior 029354d97e7fd14f7de9fba68cfe1dd59f55036e.

## Evidências

- 23 testes passaram: proprietário, outros usuários, identidade adulterada, revogação, paginação, tamanho, rate limit, falha de serviço e restrição da leitura elevada.
- Build Astro concluído.
- Produção: /, /admin360.html, /agenda.html e /ptp_command_api.js responderam HTTP 200.
- Sem token: HTTP 401 session_required.
- Token deliberadamente inválido: HTTP 500 com corpo vazio na camada gerenciada, sem dados privados; classificação desse erro de token inválido permanece uma melhoria técnica. O teste autenticado real foi bem-sucedido.

Fonte técnica: https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/query-data-items?apiView=SDK

Plataforma: https://headless-imjmmxsthlj-pedrousinae-140b.wix-site-host.com
Centro de Comando: https://headless-imjmmxsthlj-pedrousinae-140b.wix-site-host.com/admin360.html

O projeto completo da hospedagem gerenciada é a fonte atual do frontend e do endpoint; o antigo backend Render continua disponível, mas não é mais chamado pelo painel publicado.
