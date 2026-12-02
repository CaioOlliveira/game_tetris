/*
  TETRIS ESP32 - Wi-Fi direto, iPhone e Android (sem Bluetooth)
  Placa: ESP32 Dev Module / ESP32-WROOM-32
  Requer apenas o pacote 'esp32 by Espressif Systems' no Arduino IDE.

  Botao ESQUERDA: GPIO25 -> contato -> GND
  Botao DIREITA:  GPIO27 -> contato -> GND
  Botao GIRAR:    GPIO26 -> contato -> GND
  Botao DESCER:   GPIO32 -> contato -> GND
  LEDs embutidos: ESQ=13, DIR=14, GIRAR=21, DESCER=22 (limitar corrente!)
  Buzzer passivo: GPIO33 (use driver se o modulo exigir mais corrente)
  LED vermelho (sem celular WiFi): GPIO18 -> resistor -> LED -> GND
  LED verde (celular WiFi conectado): GPIO19 -> resistor -> LED -> GND

  Wi-Fi: TETRIS-ESP32, senha: tetris1234
  Site: http://192.168.4.1
  Se a rede disser 'sem internet', permaneca conectado.
*/
#include <Arduino.h>
#include <WiFi.h>
#include <WebServer.h>
#include <esp_arduino_version.h>
#include "site.h"

constexpr uint8_t ESQ=25, DIR=27, GIR=26, DESCER=32, BUZ=33;
constexpr uint8_t LED_ESQ=13, LED_DIR=14, LED_GIR=21, LED_DESCER=22;
constexpr uint8_t LED_VERMELHO=18, LED_VERDE=19;
const char* WIFI_NOME="TETRIS-ESP32";
const char* WIFI_SENHA="tetris1234";
WebServer servidor(80);

// Ids das pecas 0..6: I, O, T, S, Z, J, L; a tela recebe 1..7.
const uint16_t FORMAS[7]={0x0F00,0x6600,0x4E00,0x6C00,0xC600,0x8E00,0x2E00};
uint8_t campo[20][10]={}, saco[7], restantes=0, atual=0, proxima=0;
int8_t px=3,py=-1;
uint8_t rot=0, situacao=1; // 0=jogando, 1=pausado/esperando, 2=fim
// The existing status remains playing/paused/over; screen also identifies the menus.
enum Tela { JOGO, MENU, MANUAL };
Tela tela=MENU;
uint8_t opcaoMenu=0;
uint32_t pontos=0, linhas=0, nivel=1, queda=0, trava=0, somAte=0;

bool bloco(uint8_t id,uint8_t r,int x,int y){
  if(id==1) return x>=1 && x<=2 && y>=1 && y<=2;
  for(uint8_t i=0;i<(r&3);i++){int t=x;x=3-y;y=t;}
  return (FORMAS[id]>>(15-(y*4+x)))&1;
}
bool colisao(int x,int y,uint8_t r){
  for(int a=0;a<4;a++) for(int b=0;b<4;b++) if(bloco(atual,r,b,a)){
    int cx=x+b, cy=y+a;
    if(cx<0||cx>=10||cy>=20||(cy>=0 && campo[cy][cx])) return true;
  }
  return false;
}
uint8_t sortear(){
  if(!restantes){
    for(int i=0;i<7;i++) saco[i]=i;
    for(int i=6;i>0;i--){int j=random(i+1);uint8_t t=saco[i];saco[i]=saco[j];saco[j]=t;}
    restantes=7;
  }
  return saco[--restantes];
}
void pararSom(){
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcWriteTone(BUZ,0);
#else
  ledcWriteTone(0,0);
#endif
}
void beep(int hz=500,int ms=55){
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcWriteTone(BUZ,hz);
#else
  ledcWriteTone(0,hz);
#endif
  somAte=millis()+ms;
}
void gerar(){
  atual=proxima; proxima=sortear(); px=3; py=-1; rot=0; trava=0;
  if(colisao(px,py,rot)){situacao=2;beep(180,350);}
}
void iniciar(){
  tela=JOGO;
  memset(campo,0,sizeof(campo)); restantes=0; proxima=sortear();
  pontos=linhas=0; nivel=1; queda=trava=0; situacao=0;
  gerar(); beep(600,120);
}
void fixar(){
  bool topo=false;
  for(int y=0;y<4;y++) for(int x=0;x<4;x++) if(bloco(atual,rot,x,y)){
    if(py+y<0) topo=true;
    else if(py+y<20 && px+x>=0 && px+x<10) campo[py+y][px+x]=atual+1;
  }
  if(topo){situacao=2;beep(180,350);return;}
  int apagadas=0;
  for(int y=19;y>=0;y--){
    bool cheia=true;
    for(int x=0;x<10;x++) if(!campo[y][x]) cheia=false;
    if(cheia){
      for(int a=y;a>0;a--) memcpy(campo[a],campo[a-1],10);
      memset(campo[0],0,10); apagadas++; y++;
    }
  }
  const int premio[]={0,100,300,500,800};
  pontos+=premio[min(apagadas,4)]*nivel; linhas+=apagadas; nivel=1+linhas/10;
  beep(apagadas?850:260,apagadas?160:45); gerar();
}
void acao(char c){
  if(c=='N'){iniciar();return;}
  if(tela==MANUAL){
    if(c=='T' || c=='V') tela=MENU;
    return;
  }
  if(tela==MENU){
    if(c=='L') opcaoMenu=1;
    else if(c=='B') opcaoMenu=0;
    else if(c=='A' || (c=='T' && opcaoMenu==1)){opcaoMenu=1;tela=MANUAL;}
    else if(c=='T') iniciar();
    return;
  }
  if(c=='P'){
    if(situacao!=2) situacao=(situacao==0?1:0);
    return;
  }
  if(situacao!=0) return;
  if(c=='L' && !colisao(px-1,py,rot)){px--;beep(230,25);}
  if(c=='D' && !colisao(px+1,py,rot)){px++;beep(230,25);}
  if(c=='T'){
    uint8_t nr=(rot+1)%4;
    if(!colisao(px,py,nr)){rot=nr;beep(440,45);}
    else if(!colisao(px-1,py,nr)){px--;rot=nr;beep(440,45);}
    else if(!colisao(px+1,py,nr)){px++;rot=nr;beep(440,45);}
  }
  if(c=='B'){
    if(!colisao(px,py+1,rot)){py++;pontos++;trava=0;}
    else if(trava>=500) fixar();
  }
  if(c=='H'){
    while(!colisao(px,py+1,rot)){py++;pontos+=2;}
    fixar();
  }
}

// API usada pelo site: GET /api/state e POST /api/action?action=restart|left|right|rotate|down|drop|pause
void estado(){
  String s; s.reserve(850);
  s="{\"v\":1,\"board\":[";
  for(int y=0;y<20;y++){
    if(y)s+=','; s+='[';
    for(int x=0;x<10;x++){if(x)s+=',';s+=char('0'+campo[y][x]);}
    s+=']';
  }
  s+="],\"active\":{\"id\":"+String(atual+1)+",\"m\":[";
  for(int y=0;y<4;y++){
    if(y)s+=',';s+='[';
    for(int x=0;x<4;x++){if(x)s+=',';s+=char('0'+(bloco(atual,rot,x,y)?atual+1:0));}
    s+=']';
  }
  s+="],\"x\":"+String(px)+",\"y\":"+String(py)+"},\"next\":"+String(proxima+1);
  s+=",\"score\":"+String(pontos)+",\"lines\":"+String(linhas)+",\"level\":"+String(nivel);
  const char* screen=tela==MENU?"menu":tela==MANUAL?"help":situacao==0?"playing":situacao==1?"paused":"over";
  s+=",\"screen\":\""+String(screen)+"\",\"menuSelection\":"+String(opcaoMenu);
  s+=",\"status\":\""+String(situacao==0?"playing":situacao==1?"paused":"over")+"\"}";
  servidor.sendHeader("Cache-Control","no-store");
  servidor.send(200,"application/json",s);
}
void comando(){
  String a=servidor.arg("action");
  char c='?';
  if(a=="restart"||a=="start")c='N';
  else if(a=="help")c='A';
  else if(a=="back")c='V';
  else if(a=="pause")c='P';
  else if(a=="left")c='L';
  else if(a=="right")c='D';
  else if(a=="rotate")c='T';
  else if(a=="down")c='B';
  else if(a=="drop")c='H';
  if(c=='?'){servidor.send(400,"application/json","{\"error\":\"invalid action\"}");return;}
  acao(c);
  servidor.send(200,"application/json","{\"ok\":true}");
}

struct Botao{
  uint8_t pin; char comando;
  bool leitura=HIGH,estavel=HIGH;
  uint32_t mudou=0,proximaQueda=0;
};
Botao botoes[]={{ESQ,'L'},{GIR,'T'},{DIR,'D'},{DESCER,'B'}};
void lerBotoes(uint32_t agora){
  for(Botao &b:botoes){
    bool leitura=digitalRead(b.pin);
    if(leitura!=b.leitura){b.leitura=leitura;b.mudou=agora;}
    if(leitura!=b.estavel && agora-b.mudou>=25){
      b.estavel=leitura;
      if(leitura==LOW){acao(b.comando);b.proximaQueda=agora+45;}
    }
    if(b.pin==DESCER && b.estavel==LOW && (int32_t)(agora-b.proximaQueda)>=0){
      if(situacao==0) acao('B');
      b.proximaQueda=agora+45;
    }
  }
}
void setup(){
  Serial.begin(115200);
  const uint8_t entradas[]={ESQ,GIR,DIR,DESCER};
  const uint8_t saidas[]={LED_ESQ,LED_DIR,LED_GIR,LED_DESCER,LED_VERMELHO,LED_VERDE};
  for(uint8_t p:entradas)pinMode(p,INPUT_PULLUP);
  for(uint8_t p:saidas)pinMode(p,OUTPUT);
  for(uint8_t i=0;i<4;i++)digitalWrite(saidas[i],HIGH);
  digitalWrite(LED_VERMELHO,HIGH); digitalWrite(LED_VERDE,LOW);
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcAttach(BUZ,1000,8);
#else
  ledcSetup(0,1000,8);ledcAttachPin(BUZ,0);
#endif
  pararSom(); randomSeed(esp_random());
  // O primeiro jogo começa com INICIAR ou com o botão físico de girar.
  WiFi.mode(WIFI_AP);
  WiFi.softAPConfig(IPAddress(192,168,4,1),IPAddress(192,168,4,1),IPAddress(255,255,255,0));
  bool ok=WiFi.softAP(WIFI_NOME,WIFI_SENHA);
  servidor.on("/",HTTP_GET,[]{servidor.sendHeader("Cache-Control","no-store");servidor.send_P(200,"text/html; charset=utf-8",SITE_HTML);});
  servidor.on("/api/state",HTTP_GET,estado);
  servidor.on("/api/action",HTTP_POST,comando);
  servidor.onNotFound([]{servidor.send(404,"text/plain","Not found");});
  servidor.begin();
  Serial.printf("Wi-Fi %s | Rede: %s | Senha: %s | Site: http://%s\n",ok?"OK":"ERRO",WIFI_NOME,WIFI_SENHA,WiFi.softAPIP().toString().c_str());
}
void loop(){
  uint32_t agora=millis();
  static uint32_t antes=agora;
  uint32_t delta=min((uint32_t)(agora-antes),(uint32_t)100);
  antes=agora;
  servidor.handleClient();
  lerBotoes(agora);
  bool online=WiFi.softAPgetStationNum()>0;
  digitalWrite(LED_VERDE,online?HIGH:LOW);
  digitalWrite(LED_VERMELHO,online?LOW:HIGH);
  if(situacao==0){
    queda+=delta;
    uint32_t intervalo=max(75,800-(int)(nivel-1)*65);
    if(queda>=intervalo){
      queda=0;
      if(!colisao(px,py+1,rot)) py++;
    }
    if(colisao(px,py+1,rot)){
      trava+=delta;
      if(trava>=500){fixar();trava=0;}
    }else trava=0;
  }
  if(somAte && (int32_t)(agora-somAte)>=0){pararSom();somAte=0;}
  delay(1);
}
