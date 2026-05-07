import random

numero_secreto = random.randint(1, 100)
tentativas = 0
max_tentativas = 10

print("=== Jogo de Adivinhar ===")
print(f"Estou pensando em um número entre 1 e 100.")
print(f"Você tem {max_tentativas} tentativas. Boa sorte!\n")

while tentativas < max_tentativas:
    try:
        chute = int(input("Seu chute: "))
    except ValueError:
        print("Digite um número válido!\n")
        continue

    tentativas += 1
    restantes = max_tentativas - tentativas

    if chute < numero_secreto:
        print(f"Muito baixo! Tentativas restantes: {restantes}\n")
    elif chute > numero_secreto:
        print(f"Muito alto! Tentativas restantes: {restantes}\n")
    else:
        print(f"Parabéns! Você acertou em {tentativas} tentativa(s)!")
        break
else:
    print(f"Que pena! O número era {numero_secreto}. Tente novamente!")
