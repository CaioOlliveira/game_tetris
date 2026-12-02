# Firmware Tetris ESP32

O sketch atual é [TetrisESP32_WiFi.ino](TetrisESP32_WiFi/TetrisESP32_WiFi.ino). A pasta contém também o [site.h](TetrisESP32_WiFi/site.h) pronto para gravar. O ESP32-WROOM-32 cria seu próprio ponto de acesso e serve o site diretamente da Flash. O sketch em `tetris_esp32/` é a versão Bluetooth anterior, com outra pinagem.

## Componentes e ligações

| Componente | ESP32 | Outra ponta |
|---|---|---|
| Esquerda | GPIO 25 | GND |
| LED esquerda | GPIO 13 | GND via resistor em série |
| Direita | GPIO 27 | GND |
| LED direita | GPIO 14 | GND via resistor em série |
| Girar | GPIO 26 | GND |
| LED girar | GPIO 21 | GND via resistor em série |
| Descer | GPIO 32 | GND |
| LED descer | GPIO 22 | GND via resistor em série |
| Buzzer passivo | GPIO 33 | GND, com circuito de acionamento adequado ao buzzer |
| Wi-Fi vermelho | GPIO 18 | GND via resistor em série |
| Wi-Fi verde | GPIO 19 | GND via resistor em série |

Os botões usam `INPUT_PULLUP`: ficam em nível alto quando soltos e são acionados ao ligar o pino ao GND. Esquerda, Direita e Girar atuam uma vez por clique. Durante a partida, segurar Descer acelera a queda. Os quatro LEDs dos botões permanecem acesos. O vermelho indica que a rede Wi-Fi está sem clientes. O verde acende quando há pelo menos um cliente associado. Para o buzzer, confira corrente e tensão do seu módulo; se exceder a capacidade do GPIO, use transistor e resistor. Um buzzer ativo não reproduz as notas do PWM corretamente.

## Instalação e gravação

1. Instale a [Arduino IDE](https://www.arduino.cc/en/software) e a plataforma **esp32 by Espressif Systems** na versão **3.3.12** pelo Gerenciador de Placas. A URL da plataforma é `https://espressif.github.io/arduino-esp32/package_esp32_index.json`.
2. Abra `firmware/TetrisESP32_WiFi/TetrisESP32_WiFi.ino` na IDE e mantenha o arquivo `site.h` na mesma pasta. WiFi e WebServer fazem parte do pacote Espressif.
3. Selecione **ESP32 Dev Module**, a porta USB da placa e o esquema de partição padrão para Flash de 4 MB. Clique em **Upload**. O Monitor Serial em **115200 baud** informa a rede e o IP.
4. No celular, entre na rede **TETRIS-ESP32** com a senha **tetris1234**. Se o sistema avisar que a rede está sem internet, escolha permanecer conectado.
5. Abra **http://192.168.4.1/** no Safari do iPhone ou no Chrome do Android. Toque em **INICIAR** ou confirme com o botão Girar. Para conferir a resposta da placa, abra **http://192.168.4.1/api/state**.

### Se a porta do ESP32 não aparecer no Windows

Abra o **Gerenciador de Dispositivos**. Se aparecer **CP2102 USB to UART Bridge Controller** com erro **28**, falta o driver da porta serial. Baixe o **CP210x Universal Windows Driver** na [página oficial da Silicon Labs](https://www.silabs.com/software-and-tools/usb-to-uart-bridge-vcp-drivers), extraia o ZIP e instale `silabser.inf` com uma conta de administrador. No Windows 11, talvez seja necessário usar **Mostrar mais opções** para ver **Instalar**; também é possível escolher **Atualizar driver** no Gerenciador de Dispositivos e apontar para a pasta extraída. Depois, desconecte e reconecte a placa e selecione a nova porta **COM** em **Ferramentas > Porta** na Arduino IDE. A **COM1** interna do PC não é a porta do ESP32.

## Compilação e Flash

A partir da raiz do repositório, com Python 3, Arduino CLI e o pacote ESP32 instalados:

```sh
python scripts/embed_site.py
arduino-cli compile --fqbn esp32:esp32:esp32 firmware/TetrisESP32_WiFi
```

| Medição nesta versão | Bytes |
|---|---:|
| Página em Flash, incluindo o terminador de `SITE_HTML` | 23.670 |
| Imagem da aplicação Wi-Fi compilada (`.ino.bin`) | 964.800 |
| Capacidade da partição da aplicação, configuração padrão testada | 1.310.720 |
| Margem da imagem nessa partição | 345.920 |

A imagem já inclui a página. O cabeçalho é gravado como `PROGMEM`, e a rota principal o envia com `send_P`. Ao editar o site ou trocar o esquema de partições, regenere o cabeçalho e confira a nova compilação.
