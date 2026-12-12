"""Rodas de pista do GT3 RS. Unidades em metros, eixo local X para fora."""

from math import cos, pi, sin, tau

import bpy


def criar_rodas(parent, collection, material):
    """Cada par compartilha a malha. As pinças não giram com as rodas."""
    borracha = material("Pneu • Composto de pista", (.011, .012, .014), 0, .64)
    cavidade = material("Roda • Cavidades", (.002, .0025, .003), 0, .77)
    grafite = material("Roda • Grafite forjado", (.049, .056, .068), .78, .29)
    usinado = material("Roda • Arestas usinadas", (.32, .35, .39), .91, .24)
    rotor = material("Freio • Aço escovado", (.19, .178, .16), .72, .42)
    vermelho = material("Freio • Vermelho", (.65, .009, .005), .27, .24)

    def ponto(x, raio, angulo, deslocamento=0):
        c, s = cos(angulo), sin(angulo)
        return x, raio*c-deslocamento*s, raio*s+deslocamento*c

    for eixo, centro, longitudinal, raio, largura in (
        ("D", .806, -1.32, .347, .275),
        ("T", .824, 1.14, .360, .315),
    ):
        h, escala = largura/2, raio/.347
        vertices, faces, estilos = [], [], []

        def anel(pontos):
            inicio = len(vertices)
            vertices.extend(pontos)
            return list(range(inicio, len(vertices)))

        def face(indices, acabamento, suave=False):
            faces.append(indices)
            estilos.append((acabamento, suave))

        def unir(a, b, acabamento, suave=False):
            for i in range(len(a)):
                face((a[i-1], b[i-1], b[i], a[i]), acabamento, suave)

        def tornear(perfil, n):
            # O material de cada ponto vale até o próximo ponto do perfil.
            aneis = [anel(ponto(x*h, r*escala, tau*i/n) for i in range(n))
                     for x, r, _, _ in perfil]
            for i, (_, _, mat, suave) in enumerate(perfil):
                unir(aneis[i], aneis[(i+1) % len(aneis)], mat, suave)

        def malha(nome):
            me = bpy.data.meshes.new(nome)
            me.from_pydata(vertices, [], faces)
            materiais = list(dict.fromkeys(mat for mat, _ in estilos))
            for mat in materiais:
                me.materials.append(mat)
            for p, (mat, suave) in zip(me.polygons, estilos):
                p.material_index = materiais.index(mat)
                p.use_smooth = suave
            me.update()
            vertices.clear()
            faces.clear()
            estilos.clear()
            return me

        # Flancos abaulados e dois sulcos em V na banda de rodagem.
        tornear([
            (.925, .259, borracha, True), (1, .300, borracha, True),
            (.969, .326, borracha, True), (.864, .342, borracha, True),
            (.716, .347, borracha, True), (.35, .347, cavidade, False),
            (.325, .343, cavidade, False), (.30, .347, borracha, True),
            (-.30, .347, cavidade, False), (-.325, .343, cavidade, False),
            (-.35, .347, borracha, True), (-.716, .347, borracha, True),
            (-.89, .34, borracha, True), (-1, .308, borracha, True),
            (-.925, .259, borracha, False),
        ], 44)
        tornear([
            (.935, .239, grafite, True), (.974, .248, grafite, False),
            (.974, .257, usinado, True), (.951, .261, grafite, True),
            (-.948, .261, grafite, True), (-.948, .242, grafite, True),
            (.805, .237, grafite, True),
        ], 44)

        # Cinco raios bifurcados com relevo e chanfro na face externa.
        contour = [(.036, -.022), (.127, -.022), (.238, -.081),
                   (.244, -.060), (.158, -.004), (.158, .004),
                   (.244, .060), (.238, .081), (.127, .022), (.036, .022)]
        dessus = [(.036, -.018), (.128, -.018), (.238, -.077),
                  (.244, -.064), (.154, -.004), (.154, .004),
                  (.244, .064), (.238, .077), (.128, .018), (.036, .018)]
        for k in range(5):
            angulo = pi/2 + k*tau/5
            def camada(perfil, profundidade):
                return anel(ponto(h*(profundidade + .033*sin((r-.04)*15)),
                                  escala*r, angulo, escala*d) for r, d in perfil)

            fundo = camada(contour, .694)
            borda = camada(contour, .872)
            topo = camada(dessus, .898)
            unir(borda, fundo, grafite)
            unir(topo, borda, grafite)
            for indices in ((0, 1, 8, 9), (1, 4, 5, 8), (1, 2, 3, 4), (5, 6, 7, 8)):
                face([fundo[i] for i in reversed(indices)], grafite)
                face([topo[i] for i in indices], grafite)

        # Cubo, porca de fixação central sextavada e miolo escuro.
        tornear([
            (.90, .026, grafite, False), (.926, .046, grafite, True),
            (.866, .055, grafite, True), (.33, .055, grafite, False),
            (.33, .026, grafite, True),
        ], 16)
        base = anel(ponto(.85*h, .032, i*tau/6) for i in range(6))
        topo = anel(ponto(.967*h, .032, i*tau/6) for i in range(6))
        centro_porcas = anel(ponto(.976*h, .025, i*tau/6) for i in range(6))
        unir(topo, base, usinado)
        unir(centro_porcas, topo, usinado)
        face(centro_porcas, grafite)
        face(base[::-1], grafite)

        # Disco ventilado e duas fileiras de perfurações simuladas.
        tornear([
            (.437, .055, rotor, False), (.437, .202, rotor, True),
            (.342, .202, grafite, False), (.342, .055, grafite, True),
        ], 28)
        for i in range(28):
            a, r = tau*i/28, (.181 if i % 2 else .151)*escala
            pontos = [ponto(.437*h+.0008, r+.005*cos(j*tau/5), a, .005*sin(j*tau/5))
                      for j in range(5)]
            face(anel(pontos), cavidade)
        roda = malha("Roda dianteira" if eixo == "D" else "Roda traseira")

        # A pinça envolve a borda do disco e permanece atrás dos raios.
        a = 0 if eixo == "D" else pi
        perfil = [(.129, -.046), (.153, -.084), (.197, -.079), (.218, -.044),
                  (.218, .044), (.197, .079), (.153, .084), (.129, .046)]
        def pinca_anel(x, escala_local):
            return anel(ponto(x*h, escala*(.17+(r-.17)*escala_local), a,
                              escala*d*escala_local) for r, d in perfil)

        costas = pinca_anel(.47, 1)
        meio = pinca_anel(.59, 1)
        frente = pinca_anel(.64, .85)
        unir(meio, costas, vermelho)
        unir(frente, meio, vermelho)
        face(costas[::-1], vermelho)
        face(frente, vermelho)
        faixa = anel(ponto(.646*h, r*escala, a, d) for r, d in
                     ((.172, -.042), (.181, -.042), (.181, .042), (.172, .042)))
        face(faixa, grafite)
        pinca = malha("Pinça dianteira" if eixo == "D" else "Pinça traseira")

        for lateral, sinal in (("E", -1), ("D", 1)):
            for nome, me in (("Roda", roda), ("Pinca", pinca)):
                ob = bpy.data.objects.new(f"{nome}_{eixo}{lateral}", me)
                collection.objects.link(ob)
                ob.parent = parent
                ob.location = sinal*centro, longitudinal, raio
                if sinal < 0:
                    ob.rotation_euler.y = pi
