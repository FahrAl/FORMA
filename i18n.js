const localeNames = ['ar', 'en', 'es', 'de', 'tr'];
const translations = new Map([["المميزات","Features","Funciones","Funktionen","Özellikler"],
["القوالب","Templates","Plantillas","Vorlagen","Şablonlar"],
["الأسعار","Pricing","Precios","Preise","Fiyatlar"],
["تسجيل الدخول","Log in","Iniciar sesión","Anmelden","Giriş yap"],
["ابدأ مجاناً","Start free","Empieza gratis","Kostenlos starten","Ücretsiz başla"],
["صُممت لتجعل الأسئلة أجمل","Designed for better questions","Diseñado para mejores preguntas","Für bessere Fragen entwickelt","Daha iyi sorular için tasarlandı"],
["حوّل الأسئلة إلى","Turn questions into","Convierte las preguntas en","Mach aus Fragen","Soruları dönüştür"],
["حوارات مُلهمة.","meaningful conversations.","conversaciones que inspiran.","inspirierende Gespräche.","ilham veren sohbetlere."],
["أنشئ نماذج واستبيانات عربية أنيقة في دقائق. اجمع الردود، افهم جمهورك، واتخذ قرارات أفضل — بدون تعقيد.","Create polished forms and surveys in minutes. Collect responses, understand your audience, and make better decisions.","Crea formularios y encuestas en minutos. Recoge respuestas, conoce a tu público y toma mejores decisiones.","Erstelle Formulare und Umfragen in wenigen Minuten. Sammle Antworten, lerne deine Zielgruppe kennen und triff bessere Entscheidungen.","Dakikalar içinde form ve anket oluştur. Yanıtları topla, kitleni tanı ve daha iyi kararlar al."],
["أنشئ نموذجك الأول","Create your first form","Crea tu primer formulario","Erstelle dein erstes Formular","İlk formunu oluştur"],
["شاهد كيف تعمل","See how it works","Mira cómo funciona","So funktioniert’s","Nasıl çalıştığını gör"],
["✓ مجاني للبدء","✓ Free to start","✓ Empieza gratis","✓ Kostenloser Einstieg","✓ Ücretsiz başlangıç"],
["✓ لا تحتاج بطاقة بنكية","✓ No card needed","✓ Sin tarjeta","✓ Keine Karte nötig","✓ Kart gerekmez"],
["✓ واجهة بخمس لغات","✓ Available in five languages","✓ Disponible en cinco idiomas","✓ In fünf Sprachen verfügbar","✓ Beş dilde kullanılabilir"],
["السؤال ٢ من ٥","Question 2 of 5","Pregunta 2 de 5","Frage 2 von 5","Soru 2 / 5"],
["كيف تصف تجربتك معنا؟","How was your experience with us?","¿Cómo fue tu experiencia con nosotros?","Wie war deine Erfahrung mit uns?","Bizimle deneyimin nasıldı?"],
["رائعة","Excellent","Excelente","Ausgezeichnet","Mükemmel"],
["جيدة","Good","Buena","Gut","İyi"],
["مقبولة","Fair","Aceptable","In Ordnung","Orta"],
["ضعيفة","Poor","Mala","Schlecht","Kötü"],
["التالي","Next","Siguiente","Weiter","İleri"],
["كل ما تحتاجه","Everything you need","Todo lo que necesitas","Alles, was du brauchst","İhtiyacın olan her şey"],
["من فكرة إلى نتائج، في مكان واحد","From idea to results in one place","De la idea a los resultados en un solo lugar","Von der Idee zum Ergebnis an einem Ort","Fikirden sonuca tek yerde"],
["أدوات قوية بواجهة بسيطة تساعدك على بناء نماذج احترافية دون خبرة تقنية.","Build professional forms with simple tools and no coding.","Crea formularios profesionales con herramientas sencillas y sin programar.","Erstelle professionelle Formulare mit einfachen Werkzeugen und ohne Programmierkenntnisse.","Basit araçlarla kod yazmadan profesyonel formlar oluştur."],
["منشئ ذكي وسريع","Fast form builder","Editor rápido","Schneller Formulareditor","Hızlı form düzenleyici"],
["أضف الأسئلة ورتبها وخصصها بسهولة. احفظ تلقائياً وعاين النتيجة فوراً.","Add, arrange, and customize questions. Preview your work instantly.","Añade, ordena y personaliza preguntas. Previsualiza el resultado al instante.","Füge Fragen hinzu, ordne sie an und passe sie an. Prüfe sofort die Vorschau.","Soruları ekle, sırala ve özelleştir. Sonucu anında önizle."],
["منطق وتخصيص","Logic and customization","Lógica y personalización","Logik und Anpassung","Mantık ve özelleştirme"],
["وجّه المشارك حسب إجاباته واجعل كل تجربة شخصية وأكثر صلة.","Guide participants based on their answers.","Guía a los participantes según sus respuestas.","Leite Teilnehmende anhand ihrer Antworten weiter.","Katılımcıları yanıtlarına göre yönlendir."],
["تحليلات واضحة","Clear analytics","Análisis claros","Übersichtliche Analysen","Anlaşılır analizler"],
["راقب نسب الإكمال والردود وحوّل البيانات إلى رؤى قابلة للتنفيذ.","Track completion and responses to understand your results.","Consulta las respuestas y las tasas de finalización.","Verfolge Antworten und Abschlussquoten.","Yanıtları ve tamamlanma oranlarını takip et."],
["قوالب جاهزة","Ready-made templates","Plantillas listas para usar","Fertige Vorlagen","Hazır şablonlar"],
["ابدأ من نقطة متقدمة","Get a head start","Empieza con ventaja","Starte mit einer Vorlage","Bir adım önde başla"],
["رضا العملاء","Customer satisfaction","Satisfacción del cliente","Kundenzufriedenheit","Müşteri memnuniyeti"],
["قياس التجربة والولاء","Measure experience and loyalty","Mide la experiencia y la fidelidad","Miss Erfahrung und Kundentreue","Deneyimi ve sadakati ölç"],
["تسجيل فعالية","Event registration","Inscripción a eventos","Veranstaltungsanmeldung","Etkinlik kaydı"],
["اجمع بيانات الحضور","Collect attendee details","Recoge los datos de asistentes","Erfasse Teilnehmerdaten","Katılımcı bilgilerini topla"],
["طلب توظيف","Job application","Solicitud de empleo","Bewerbung","İş başvurusu"],
["استقبل المرشحين","Receive applications","Recibe candidaturas","Empfange Bewerbungen","Başvuruları al"],
["اختبار معرفي","Knowledge quiz","Cuestionario","Wissensquiz","Bilgi testi"],
["أسئلة اختيار من متعدد","Multiple-choice questions","Preguntas de opción múltiple","Multiple-Choice-Fragen","Çoktan seçmeli sorular"],
["جاهز لصناعة شيء رائع؟","Ready to get started?","¿Listo para empezar?","Bereit loszulegen?","Başlamaya hazır mısın?"],
["ابدأ مجاناً. طوّر خطتك عندما تكبر.","Start for free and upgrade as you grow.","Empieza gratis y amplía tu plan cuando crezcas.","Starte kostenlos und wechsle bei Bedarf den Tarif.","Ücretsiz başla, büyüdükçe planını yükselt."],
["ابدأ الآن","Get started","Empieza ahora","Jetzt starten","Şimdi başla"],
["＋ نموذج جديد","＋ New form","＋ Nuevo formulario","＋ Neues Formular","＋ Yeni form"],
["نماذجي","My forms","Mis formularios","Meine Formulare","Formlarım"],
["الردود","Responses","Respuestas","Antworten","Yanıtlar"],
["مستخدم FORMA","FORMA user","Usuario de FORMA","FORMA-Konto","FORMA kullanıcısı"],
["خروج","Log out","Cerrar sesión","Abmelden","Çıkış yap"],
["مرحباً،","Hello,","Hola,","Hallo,","Merhaba,"],
["لنصنع اليوم نموذجاً يستحق الإجابة.","Create a form and start collecting responses.","Crea un formulario y empieza a recibir respuestas.","Erstelle ein Formular und sammle Antworten.","Bir form oluştur ve yanıt toplamaya başla."],
["ابحث في نماذجك","Search your forms","Busca en tus formularios","Formulare durchsuchen","Formlarında ara"],
["أنشئ حسابك","Create your account","Crea tu cuenta","Erstelle dein Konto","Hesabını oluştur"],
["وابدأ في إنشاء نماذج أفضل اليوم","Start creating better forms today","Empieza a crear mejores formularios","Erstelle noch heute bessere Formulare","Bugün daha iyi formlar oluşturmaya başla"],
["الاسم الكامل","Full name","Nombre completo","Vollständiger Name","Ad soyad"],
["مثال: محمد أحمد","e.g. Alex Smith","Ej.: Ana García","Z. B. Alex Müller","Ör. Deniz Yılmaz"],
["البريد الإلكتروني","Email","Correo electrónico","E-Mail-Adresse","E-posta"],
["كلمة المرور","Password","Contraseña","Passwort","Parola"],
["6 أحرف على الأقل","At least 6 characters","Al menos 6 caracteres","Mindestens 6 Zeichen","En az 6 karakter"],
["إنشاء حساب","Create account","Crear cuenta","Konto erstellen","Hesap oluştur"],
["أو","or","o","oder","veya"],
["G المتابعة باستخدام Google","G Continue with Google","G Continuar con Google","G Mit Google fortfahren","G Google ile devam et"],
["لديك حساب؟","Already have an account?","¿Ya tienes cuenta?","Du hast bereits ein Konto?","Hesabın var mı?"],
["سجّل الدخول","Log in","Inicia sesión","Anmelden","Giriş yap"],
["عنوان النموذج","Form title","Título del formulario","Formulartitel","Form başlığı"],
["✓ تم الحفظ","✓ Saved","✓ Guardado","✓ Gespeichert","✓ Kaydedildi"],
["معاينة","Preview","Vista previa","Vorschau","Önizleme"],
["حفظ","Save","Guardar","Speichern","Kaydet"],
["نشر","Publish","Publicar","Veröffentlichen","Yayımla"],
["أضف سؤالاً","Add a question","Añadir pregunta","Frage hinzufügen","Soru ekle"],
["إجابة قصيرة","Short answer","Respuesta corta","Kurze Antwort","Kısa yanıt"],
["إجابة طويلة","Long answer","Respuesta larga","Lange Antwort","Uzun yanıt"],
["اختيار متعدد","Multiple choice","Opción múltiple","Auswahlfrage","Çoktan seçmeli"],
["تقييم","Rating","Valoración","Bewertung","Değerlendirme"],
["بريد إلكتروني","Email","Correo electrónico","E-Mail","E-posta"],
["تاريخ","Date","Fecha","Datum","Tarih"],
["مرحباً بك","Welcome","Te damos la bienvenida","Willkommen","Hoş geldiniz"],
["يسعدنا أن نسمع رأيك. لن يستغرق هذا النموذج أكثر من دقيقتين.","We’d love your feedback. This form takes less than two minutes.","Nos interesa tu opinión. El formulario toma menos de dos minutos.","Wir freuen uns über dein Feedback. Das Formular dauert weniger als zwei Minuten.","Görüşünü almak isteriz. Bu form iki dakikadan kısa sürer."],
["＋ أضف سؤالاً","＋ Add a question","＋ Añadir pregunta","＋ Frage hinzufügen","＋ Soru ekle"],
["إنشاء نموذج","Create form","Crear formulario","Formular erstellen","Form oluştur"],
["اسم النموذج","Form name","Nombre del formulario","Formularname","Form adı"],
["مثال: استبيان رضا العملاء","e.g. Customer satisfaction survey","Ej.: Encuesta de satisfacción","Z. B. Umfrage zur Kundenzufriedenheit","Ör. Müşteri memnuniyeti anketi"],
["متابعة للتصميم","Continue to editor","Continuar al editor","Weiter zum Editor","Düzenleyiciye geç"],
["إلغاء","Cancel","Cancelar","Abbrechen","İptal"],
["مرحباً بعودتك","Welcome back","Te damos la bienvenida de nuevo","Willkommen zurück","Tekrar hoş geldin"],
["سجّل الدخول للوصول إلى نماذجك","Log in to access your forms","Inicia sesión para acceder a tus formularios","Melde dich an, um deine Formulare zu öffnen","Formlarına erişmek için giriş yap"],
["ليس لديك حساب؟","New here?","¿Aún no tienes cuenta?","Du hast noch kein Konto?","Hesabın yok mu?"],
["أنشئ حساباً","Create an account","Crea una cuenta","Konto erstellen","Hesap oluştur"],
["مستخدم","User","Usuario","Nutzer","Kullanıcı"],
["إجمالي النماذج","Total forms","Total de formularios","Formulare insgesamt","Toplam form"],
["معدل الإكمال","Completion rate","Tasa de finalización","Abschlussquote","Tamamlanma oranı"],
["منشور","Published","Publicado","Veröffentlicht","Yayımlandı"],
["مسودة","Draft","Borrador","Entwurf","Taslak"],
["سؤال","Questions","Preguntas","Fragen","Soru"],
["رد","Responses","Respuestas","Antworten","Yanıt"],
["تعديل","Edit","Editar","Bearbeiten","Düzenle"],
["نسخ الرابط","Copy link","Copiar enlace","Link kopieren","Bağlantıyı kopyala"],
["حذف","Delete","Eliminar","Löschen","Sil"],
["أنشئ أول نموذج لك","Create your first form","Crea tu primer formulario","Erstelle dein erstes Formular","İlk formunu oluştur"],
["ابدأ من صفحة فارغة أو استخدم أحد القوالب الجاهزة.","Start from scratch or use a template.","Empieza desde cero o usa una plantilla.","Starte neu oder nutze eine Vorlage.","Sıfırdan başla veya şablon kullan."],
["هل تريد حذف «{title}» نهائيًا؟","Permanently delete “{title}”?","¿Eliminar «{title}» definitivamente?","„{title}“ endgültig löschen?","“{title}” kalıcı olarak silinsin mi?"],
["تم حذف النموذج","Form deleted","Formulario eliminado","Formular gelöscht","Form silindi"],
["نموذج بلا عنوان","Untitled form","Formulario sin título","Unbenanntes Formular","Adsız form"],
["أدخل اسم النموذج.","Enter a form name.","Introduce un nombre.","Gib einen Formularnamen ein.","Form adını gir."],
["السؤال","Question","Pregunta","Frage","Soru"],
["نص السؤال","Question text","Texto de la pregunta","Fragetext","Soru metni"],
["خيارات الإجابة، خيار واحد في كل سطر","Answer options, one per line","Opciones de respuesta, una por línea","Antwortoptionen, eine pro Zeile","Her satıra bir yanıt seçeneği"],
["إجابة إلزامية","Required answer","Respuesta obligatoria","Pflichtfrage","Zorunlu yanıt"],
["الخيار الأول","First option","Primera opción","Erste Option","İlk seçenek"],
["الخيار الثاني","Second option","Segunda opción","Zweite Option","İkinci seçenek"],
["الخيار الثالث","Third option","Tercera opción","Dritte Option","Üçüncü seçenek"],
["تم نشر النموذج وأصبح جاهزاً للمشاركة","Form published and ready to share","Formulario publicado y listo para compartir","Formular veröffentlicht und bereit zum Teilen","Form yayımlandı ve paylaşıma hazır"],
["تم حفظ النموذج","Form saved","Formulario guardado","Formular gespeichert","Form kaydedildi"],
["(إلزامي)","(required)","(obligatorio)","(Pflichtfeld)","(zorunlu)"],
["تجربة الإرسال","Test submission","Probar envío","Absenden testen","Gönderimi dene"],
["مستخدم Google","Google user","Usuario de Google","Google-Konto","Google kullanıcısı"],
["تم تسجيل الدخول بنجاح","Signed in successfully","Sesión iniciada","Anmeldung erfolgreich","Giriş yapıldı"],
["اكتب سؤالك هنا","Enter your question","Escribe tu pregunta","Gib deine Frage ein","Sorunu yaz"],
["تم نسخ رابط النموذج","Form link copied","Enlace copiado","Formularlink kopiert","Form bağlantısı kopyalandı"],
["لا توجد ردود جديدة بعد","No responses yet","Aún no hay respuestas","Noch keine Antworten","Henüz yanıt yok"],
["عند مشاركة نماذجك، ستظهر الإجابات والتحليلات هنا لحظة بلحظة.","Responses and analytics will appear here when you share your forms.","Aquí verás las respuestas y estadísticas al compartir tus formularios.","Nach dem Teilen erscheinen hier Antworten und Analysen.","Formlarını paylaştığında yanıtlar ve analizler burada görünür."],
["استبيان موظفين","Employee survey","Encuesta de personal","Mitarbeiterbefragung","Çalışan anketi"],
["طلب خدمة","Service request","Solicitud de servicio","Serviceanfrage","Hizmet talebi"],
["استخدم هذا القالب وخصصه كما تريد","Use and customize this template","Usa y personaliza esta plantilla","Nutze und passe diese Vorlage an","Bu şablonu kullan ve özelleştir"],
["أهلاً بك في FORMA!","Welcome to FORMA!","¡Te damos la bienvenida a FORMA!","Willkommen bei FORMA!","FORMA’ya hoş geldin!"],
["نجح التحقق من الإجابات في المعاينة.","Preview answers passed validation.","Las respuestas de prueba son válidas.","Die Testantworten sind gültig.","Önizleme yanıtları doğrulandı."],
["كيف تقيّم تجربتك معنا؟","How would you rate your experience?","¿Cómo valorarías tu experiencia?","Wie bewertest du deine Erfahrung?","Deneyimini nasıl değerlendirirsin?"],
["ما الذي يمكننا تحسينه؟","What could we improve?","¿Qué podríamos mejorar?","Was können wir verbessern?","Neyi iyileştirebiliriz?"],
["FORMA الرئيسية","FORMA home","Inicio de FORMA","FORMA-Startseite","FORMA ana sayfa"],
["إغلاق","Close","Cerrar","Schließen","Kapat"],
["اللغة","Language","Idioma","Sprache","Dil"],
["واجهة بخمس لغات","Interface in five languages","Interfaz en cinco idiomas","Oberfläche in fünf Sprachen","Beş dilde arayüz"],
["تعذر تسجيل الدخول أو إنشاء الحساب.","Could not sign in or create an account.","No se pudo iniciar sesión ni crear la cuenta.","Anmeldung oder Registrierung fehlgeschlagen.","Giriş yapılamadı veya hesap oluşturulamadı."],
["تحقق من بريدك ({email}). افتح رابط التأكيد لإكمال إنشاء حسابك، ثم سجّل الدخول.","Check your inbox ({email}). Open the confirmation link to finish creating your account, then sign in.","Revisa tu correo ({email}). Abre el enlace de confirmación para terminar de crear tu cuenta y luego inicia sesión.","Prüfe dein Postfach ({email}). Öffne den Bestätigungslink, um dein Konto fertig einzurichten, und melde dich dann an.","Gelen kutunu ({email}) kontrol et. Hesabını oluşturmayı tamamlamak için doğrulama bağlantısını aç, ardından giriş yap."],
["تعذر الاتصال بقاعدة البيانات.","Could not connect to the database.","No se pudo conectar a la base de datos.","Datenbankverbindung fehlgeschlagen.","Veritabanına bağlanılamadı."],
["انشر النموذج أولاً.","Publish the form first.","Publica el formulario primero.","Veröffentliche zuerst das Formular.","Önce formu yayımla."],
["هذا النموذج غير متاح.","This form is unavailable.","Este formulario no está disponible.","Dieses Formular ist nicht verfügbar.","Bu form kullanılamıyor."],
["إرسال الإجابات","Submit answers","Enviar respuestas","Antworten senden","Yanıtları gönder"],
["تم إرسال إجابتك.","Your response was submitted.","Se envió tu respuesta.","Deine Antwort wurde gesendet.","Yanıtın gönderildi."],
["عنوان المقدمة (اختياري)","Intro heading (optional)","Título de introducción (opcional)","Einleitungstitel (optional)","Giriş başlığı (isteğe bağlı)"],
["وصف النموذج (اختياري)","Form description (optional)","Descripción del formulario (opcional)","Formularbeschreibung (optional)","Form açıklaması (isteğe bağlı)"],
["حذف النموذج","Delete form","Eliminar formulario","Formular löschen","Formu sil"],
["تعذر حذف النموذج.","Could not delete the form.","No se pudo eliminar el formulario.","Das Formular konnte nicht gelöscht werden.","Form silinemedi."],
["الاستبيان","Survey","Encuesta","Umfrage","Anket"],
["جارٍ تحميل الاستبيان…","Loading survey…","Cargando encuesta…","Umfrage wird geladen…","Anket yükleniyor…"],
["شكرًا لك على المشاركة.","Thank you for taking part.","Gracias por participar.","Danke für deine Teilnahme.","Katıldığın için teşekkürler."],
["لم يُجب","Unanswered","Sin respuesta","Unbeantwortet","Yanıtlanmadı"],
["سؤال لم يعد موجودًا","Question no longer available","Pregunta que ya no está disponible","Frage nicht mehr verfügbar","Artık bulunmayan soru"],
["لا توجد إجابات في هذا الرد.","This response has no answers.","Este envío no contiene respuestas.","Diese Einsendung enthält keine Antworten.","Bu gönderimde yanıt yok."],
["هذا الرد سابق لحفظ نسخة الاستبيان، وقد تظهر الأسئلة بصيغتها الحالية.","This response predates form snapshots, so questions may reflect the current form.","Este envío es anterior al guardado de versiones, por lo que las preguntas pueden reflejar el formulario actual.","Diese Antwort wurde vor der Versionserfassung gesendet. Die Fragen können dem aktuellen Formular entsprechen.","Bu yanıt form sürümleri kaydedilmeden önce gönderildiği için sorular güncel formdan alınmış olabilir."]].map(row => [row[0], row]));
for (const row of [
  ['المستخدمون', 'Users', 'Usuarios', 'Benutzer', 'Kullanıcılar'],
  ['مساحة العمل', 'Workspace', 'Espacio de trabajo', 'Arbeitsbereich', 'Çalışma alanı'],
  ['مساحتي الشخصية', 'Personal workspace', 'Espacio personal', 'Persönlicher Arbeitsbereich', 'Kişisel çalışma alanı'],
  ['إنشاء النماذج', 'Create forms', 'Crear formularios', 'Formulare erstellen', 'Form oluştur'],
  ['تعديل النماذج ونشرها', 'Edit and publish forms', 'Editar y publicar formularios', 'Formulare bearbeiten und veröffentlichen', 'Formları düzenle ve yayımla'],
  ['حذف النماذج', 'Delete forms', 'Eliminar formularios', 'Formulare löschen', 'Formları sil'],
  ['عرض الردود وتنزيل المرفقات', 'View responses and download attachments', 'Ver respuestas y descargar archivos', 'Antworten ansehen und Anhänge herunterladen', 'Yanıtları görüntüle ve ekleri indir'],
  ['الصلاحيات', 'Permissions', 'Permisos', 'Berechtigungen', 'İzinler'],
  ['كل الصلاحيات', 'All permissions', 'Todos los permisos', 'Alle Berechtigungen', 'Tüm izinler'],
  ['إضافة مستخدم', 'Add user', 'Añadir usuario', 'Benutzer hinzufügen', 'Kullanıcı ekle'],
  ['أضف البريد الذي يستخدمه زميلك في FORMA. تظهر له مساحة العمل بعد التحقق من بريده وتسجيل الدخول.', 'Add the email your colleague uses for FORMA. They can access the workspace after verifying their email and signing in.', 'Añade el correo que usa tu colega en FORMA. Verá el espacio al verificarlo e iniciar sesión.', 'Gib die FORMA-E-Mail-Adresse ein. Der Arbeitsbereich erscheint nach Bestätigung und Anmeldung.', 'İş arkadaşının FORMA e-postasını ekle. Doğrulama ve giriş sonrası çalışma alanını görür.'],
  ['مستخدمو مساحة العمل', 'Workspace users', 'Usuarios del espacio', 'Benutzer des Arbeitsbereichs', 'Çalışma alanı kullanıcıları'],
  ['تعذّر تحميل المستخدمين. تأكد من تطبيق تحديث المستخدمين في Supabase.', 'Could not load users. Check the Supabase team update.', 'No se pudieron cargar los usuarios. Comprueba la actualización de Supabase.', 'Benutzer konnten nicht geladen werden. Prüfe das Supabase-Update.', 'Kullanıcılar yüklenemedi. Supabase güncellemesini kontrol et.'],
  ['إزالة الوصول', 'Remove access', 'Quitar acceso', 'Zugriff entziehen', 'Erişimi kaldır'],
  ['تأكيد إزالة الوصول', 'Confirm access removal', 'Confirmar eliminación de acceso', 'Zugriffsentzug bestätigen', 'Erişim kaldırmayı onayla'],
  ['لا يوجد مستخدمون مضافون بعد.', 'No users have been added yet.', 'Aún no hay usuarios añadidos.', 'Noch keine Benutzer hinzugefügt.', 'Henüz kullanıcı eklenmedi.'],
  ['هذا هو بريد حسابك الحالي.', 'This is your own account email.', 'Este es el correo de tu cuenta.', 'Diese Adresse gehört zu deinem Konto.', 'Bu kendi hesap e-postan.'],
  ['هذا المستخدم مضاف بالفعل.', 'This user has already been added.', 'Este usuario ya está añadido.', 'Dieser Benutzer wurde bereits hinzugefügt.', 'Bu kullanıcı zaten eklendi.'],
  ['تعذّر حفظ المستخدم. تأكد من تطبيق تحديث المستخدمين في Supabase.', 'Could not save the user. Check the Supabase team update.', 'No se pudo guardar el usuario. Comprueba la actualización de Supabase.', 'Benutzer konnte nicht gespeichert werden. Prüfe das Supabase-Update.', 'Kullanıcı kaydedilemedi. Supabase güncellemesini kontrol et.'],
  ['تم حفظ صلاحيات المستخدم.', 'User permissions saved.', 'Permisos guardados.', 'Berechtigungen gespeichert.', 'Kullanıcı izinleri kaydedildi.'],
  ['صورة الغلاف', 'Cover image', 'Imagen de portada', 'Titelbild', 'Kapak görseli'],
  ['JPG أو PNG أو WebP، بحد أقصى 512 كيلوبايت.', 'JPG, PNG or WebP, up to 512 KB.', 'JPG, PNG o WebP, hasta 512 KB.', 'JPG, PNG oder WebP, bis zu 512 KB.', 'JPG, PNG veya WebP, en fazla 512 KB.'],
  ['إزالة صورة الغلاف', 'Remove cover image', 'Quitar portada', 'Titelbild entfernen', 'Kapak görselini kaldır'],
  ['اختر صورة JPG أو PNG أو WebP لا تتجاوز 512 كيلوبايت.', 'Choose a JPG, PNG or WebP up to 512 KB.', 'Elige un JPG, PNG o WebP de hasta 512 KB.', 'Wähle ein JPG, PNG oder WebP bis zu 512 KB.', 'En fazla 512 KB boyutunda JPG, PNG veya WebP seç.'],
  ['فعّل تحديث صورة الغلاف في Supabase أولًا.', 'Apply the cover image update in Supabase first.', 'Aplica primero la actualización de portada en Supabase.', 'Installiere zuerst das Titelbild-Update in Supabase.', 'Önce Supabase kapak görseli güncellemesini uygulayın.'],
  ['تعديلات غير محفوظة', 'Unsaved changes', 'Cambios sin guardar', 'Ungespeicherte Änderungen', 'Kaydedilmemiş değişiklikler'],
  ['جارٍ الحفظ…', 'Saving…', 'Guardando…', 'Wird gespeichert…', 'Kaydediliyor…'],
  ['تعذّر الحفظ', 'Could not save', 'No se pudo guardar', 'Speichern fehlgeschlagen', 'Kaydedilemedi'],
  ['السماح بأكثر من رد', 'Allow multiple responses', 'Permitir varias respuestas', 'Mehrere Antworten erlauben', 'Birden fazla yanıta izin ver'],
  ['فعّل تحديث حدود الردود في Supabase أولًا.', 'Apply the response-limit update in Supabase first.', 'Aplica primero la actualización del límite de respuestas en Supabase.', 'Installiere zuerst das Update für Antwortlimits in Supabase.', 'Önce Supabase yanıt sınırı güncellemesini uygulayın.'],
  ['سبق إرسال رد لهذا النموذج.', 'A response has already been sent for this form.', 'Ya se envió una respuesta para este formulario.', 'Für dieses Formular wurde bereits eine Antwort gesendet.', 'Bu form için zaten bir yanıt gönderildi.'],
  ['جارٍ إرسال الإجابات…', 'Submitting responses…', 'Enviando respuestas…', 'Antworten werden gesendet…', 'Yanıtlar gönderiliyor…'],
  ['رفع المرفقات غير متاح لهذا النموذج حاليًا.', 'File uploads are currently unavailable for this form.', 'La carga de archivos no está disponible para este formulario.', 'Datei-Uploads sind für dieses Formular derzeit nicht verfügbar.', 'Bu form için dosya yükleme şu anda kullanılamıyor.'],
  ['إعداد الرد الواحد غير متاح لهذا النموذج حاليًا.', 'The single-response setting is currently unavailable for this form.', 'El límite de una respuesta no está disponible para este formulario.', 'Das Limit von einer Antwort ist für dieses Formular derzeit nicht verfügbar.', 'Tek yanıt ayarı bu form için şu anda kullanılamıyor.'],
  ['هذا النموذج مغلق ولا يستقبل ردودًا.', 'This form is closed and does not accept responses.', 'Este formulario está cerrado y no acepta respuestas.', 'Dieses Formular ist geschlossen und nimmt keine Antworten an.', 'Bu form kapalı ve yanıt kabul etmiyor.'],
  ['أكمل جميع الأسئلة الإلزامية قبل الإرسال.', 'Answer every required question before submitting.', 'Responde todas las preguntas obligatorias antes de enviar.', 'Beantworte vor dem Senden alle Pflichtfragen.', 'Göndermeden önce tüm zorunlu soruları yanıtla.'],
  ['فعّل تحديث مواعيد الإغلاق في Supabase، أو اختر مفتوح دائمًا.', 'Apply the closing-times SQL update in Supabase, or select Always open.', 'Aplica la actualización SQL de cierre en Supabase o selecciona Siempre abierto.', 'Wende das SQL-Update für Schließzeiten in Supabase an oder wähle Immer geöffnet.', 'Supabase’de kapanış SQL güncellemesini uygulayın veya Her zaman açık seçeneğini seçin.'],
  ['السنة', 'Year', 'Año', 'Jahr', 'Yıl'],
  ['الشهر', 'Month', 'Mes', 'Monat', 'Ay'],
  ['اليوم', 'Day', 'Día', 'Tag', 'Gün'],
  ['الساعة', 'Hour', 'Hora', 'Stunde', 'Saat'],
  ['الدقيقة', 'Minute', 'Minuto', 'Minute', 'Dakika'],
  ['نسخ رابط مختصر', 'Copy short link', 'Copiar enlace corto', 'Kurzlink kopieren', 'Kısa bağlantıyı kopyala'],
  ['تم نسخ الرابط المختصر', 'Short link copied', 'Enlace corto copiado', 'Kurzlink kopiert', 'Kısa bağlantı kopyalandı'],
  ['صاحب النموذج مسؤول عن محتوى هذا الاستبيان.', 'The form owner is responsible for this survey’s content.', 'La persona propietaria es responsable del contenido de este formulario.', 'Die Person, der das Formular gehört, ist für den Inhalt verantwortlich.', 'Bu anketin içeriğinden form sahibi sorumludur.'],
  ['الخيار رقم {number}', 'Option {number}', 'Opción {number}', 'Option {number}', 'Seçenek {number}'],
  ['حذف الخيار', 'Remove option', 'Eliminar opción', 'Option entfernen', 'Seçeneği kaldır'],
  ['إضافة خيار', 'Add option', 'Añadir opción', 'Option hinzufügen', 'Seçenek ekle'],
  ['استقبال الردود', 'Accepting responses', 'Recepción de respuestas', 'Antwortannahme', 'Yanıt kabulü'],
  ['حالة النموذج', 'Form availability', 'Disponibilidad del formulario', 'Formularverfügbarkeit', 'Form durumu'],
  ['مفتوح دائمًا', 'Always open', 'Siempre abierto', 'Immer geöffnet', 'Her zaman açık'],
  ['إغلاق في موعد محدد', 'Close at a scheduled time', 'Cerrar en una fecha programada', 'Zu einem bestimmten Zeitpunkt schließen', 'Belirli bir zamanda kapat'],
  ['إغلاق الآن', 'Close now', 'Cerrar ahora', 'Jetzt schließen', 'Şimdi kapat'],
  ['موعد الإغلاق بتوقيت جهازك', 'Closing time in your device’s time zone', 'Hora de cierre en la zona horaria de tu dispositivo', 'Schließzeit in der Zeitzone deines Geräts', 'Cihazının saat diliminde kapanış zamanı'],
  ['اختر موعد إغلاق في المستقبل.', 'Choose a future closing time.', 'Elige una hora de cierre futura.', 'Wähle einen zukünftigen Schließzeitpunkt.', 'Gelecekte bir kapanış zamanı seç.'],
  ['تصفية حسب النموذج', 'Filter by form', 'Filtrar por formulario', 'Nach Formular filtern', 'Forma göre filtrele'],
  ['كل النماذج', 'All forms', 'Todos los formularios', 'Alle Formulare', 'Tüm formlar'],
  ['الرد رقم', 'Response', 'Respuesta', 'Antwort', 'Yanıt'],
  ['رفع مرفق', 'File upload', 'Subir archivo', 'Datei-Upload', 'Dosya yükleme'],
  ['تنزيل المرفق', 'Download attachment', 'Descargar archivo', 'Anhang herunterladen', 'Eki indir'],
  ['PDF أو PNG أو JPG · الحد الإجمالي 2 ميغابايت', 'PDF, PNG or JPG · 2 MB total', 'PDF, PNG o JPG · 2 MB en total', 'PDF, PNG oder JPG · insgesamt 2 MB', 'PDF, PNG veya JPG · toplam 2 MB'],
  ['تحقق من نوع المرفقات وحجمها قبل الإرسال.', 'Check file types and size before sending.', 'Comprueba el tipo y el tamaño de los archivos.', 'Prüfe Dateitypen und Größe.', 'Dosya türlerini ve boyutunu kontrol et.'],
  ['تعذر إرسال الإجابات. حاول مرة أخرى.', 'Could not submit the responses. Try again.', 'No se pudieron enviar las respuestas. Inténtalo de nuevo.', 'Die Antworten konnten nicht gesendet werden. Versuche es erneut.', 'Yanıtlar gönderilemedi. Tekrar dene.'],
  ['هذا البريد مرتبط بحساب موجود. سجّل الدخول للمتابعة.', 'This email is already associated with an account. Log in to continue.', 'Este correo ya está asociado a una cuenta. Inicia sesión para continuar.', 'Diese E-Mail-Adresse ist bereits mit einem Konto verknüpft. Melde dich an, um fortzufahren.', 'Bu e-posta zaten bir hesaba bağlı. Devam etmek için giriş yap.'],
  ['خطط FORMA', 'FORMA plans', 'Planes de FORMA', 'FORMA-Tarife', 'FORMA planları'],
  ['بداية', 'Starter', 'Inicio', 'Start', 'Başlangıç'],
  ['نمو', 'Growth', 'Crecimiento', 'Wachstum', 'Büyüme'],
  ['فريق', 'Team', 'Equipo', 'Team', 'Ekip'],
  ['شهريًا', 'per month', 'al mes', 'pro Monat', 'aylık'],
  ['إنشاء النماذج ومشاركتها', 'Create and share forms', 'Crea y comparte formularios', 'Formulare erstellen und teilen', 'Form oluştur ve paylaş'],
  ['أسئلة اختيارية وإلزامية', 'Optional and required questions', 'Preguntas opcionales y obligatorias', 'Optionale Fragen und Pflichtfragen', 'İsteğe bağlı ve zorunlu sorular'],
  ['عرض الردود الفردية', 'View individual responses', 'Consulta respuestas individuales', 'Einzelne Antworten ansehen', 'Bireysel yanıtları görüntüle'],
  ['كل مزايا بداية', 'Everything in Starter', 'Todo lo de Inicio', 'Alles aus Start', 'Tüm Başlangıç özellikleri'],
  ['تصدير الردود إلى CSV', 'Export responses to CSV', 'Exporta respuestas a CSV', 'Antworten als CSV exportieren', 'Yanıtları CSV olarak dışa aktar'],
  ['تخصيص ألوان النموذج وشعاره', 'Customize form colors and logo', 'Personaliza los colores y el logo', 'Formularfarben und Logo anpassen', 'Form renklerini ve logosunu özelleştir'],
  ['كل مزايا نمو', 'Everything in Growth', 'Todo lo de Crecimiento', 'Alles aus Wachstum', 'Tüm Büyüme özellikleri'],
  ['التعاون مع 3 أعضاء', 'Collaborate with 3 members', 'Colabora con 3 miembros', 'Mit 3 Mitgliedern zusammenarbeiten', '3 üyeyle iş birliği yap'],
  ['توجيه المشارك حسب إجاباته', 'Branch based on answers', 'Adapta el recorrido según las respuestas', 'Ablauf abhängig von Antworten steuern', 'Yanıtlara göre yönlendir'],
  ['مقترحة · غير متاحة للاشتراك حاليًا', 'Proposed · Not available yet', 'Propuesto · Aún no disponible', 'Geplant · Noch nicht verfügbar', 'Önerilen · Henüz kullanılamıyor'],
  ['خطتك الحالية', 'Your current plan', 'Tu plan actual', 'Dein aktueller Tarif', 'Mevcut planın'],
  ['الإعدادات', 'Settings', 'Ajustes', 'Einstellungen', 'Ayarlar'],
  ['معلومات الحساب', 'Account details', 'Datos de la cuenta', 'Kontodaten', 'Hesap bilgileri'],
  ['حالة البريد الإلكتروني', 'Email status', 'Estado del correo', 'E-Mail-Status', 'E-posta durumu'],
  ['تم التحقق', 'Verified', 'Verificado', 'Bestätigt', 'Doğrulandı'],
  ['بانتظار التحقق', 'Awaiting verification', 'Pendiente de verificación', 'Bestätigung ausstehend', 'Doğrulama bekleniyor'],
  ['الاشتراك', 'Subscription', 'Suscripción', 'Abonnement', 'Abonelik'],
  ['الخطة الحالية', 'Current plan', 'Plan actual', 'Aktueller Tarif', 'Mevcut plan'],
  ['الخطة المجانية', 'Free plan', 'Plan gratuito', 'Kostenloser Tarif', 'Ücretsiz plan'],
  ['الاشتراكات المدفوعة غير متاحة حاليًا.', 'Paid subscriptions are currently unavailable.', 'Las suscripciones de pago aún no están disponibles.', 'Kostenpflichtige Abonnements sind derzeit nicht verfügbar.', 'Ücretli abonelikler şu anda kullanılamıyor.'],
]) translations.set(row[0], row);

let savedLocale;
try { savedLocale = localStorage.getItem('forma_locale'); } catch {}
const locale = localeNames.includes(savedLocale) ? savedLocale : 'ar';

function translate(text) {
  return translations.get(text)?.[localeNames.indexOf(locale)] ?? text;
}

document.documentElement.lang = locale;

const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
  acceptNode(node) {
    return node.parentElement.closest('script, style, option')
      ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
  },
});
while (walker.nextNode()) {
  const node = walker.currentNode;
  const text = node.data.trim();
  if (translations.has(text)) node.data = node.data.replace(text, () => translate(text));
}
for (const element of document.querySelectorAll('[placeholder], [aria-label]')) {
  for (const attribute of ['placeholder', 'aria-label']) {
    if (element.hasAttribute(attribute)) {
      element.setAttribute(attribute, translate(element.getAttribute(attribute)));
    }
  }
}

document.title = `FORMA | ${translate('نماذجي')}`;
const languagePicker = document.getElementById('languagePicker');
const currentLanguage = document.getElementById('currentLanguage');
const selectedLanguage = languagePicker?.querySelector(`[data-locale="${locale}"]`);
if (currentLanguage && selectedLanguage) {
currentLanguage.replaceChildren(...Array.from(selectedLanguage.children, element => element.cloneNode(true)));
currentLanguage.lang = locale;
selectedLanguage.setAttribute('aria-current', 'true');
languagePicker.addEventListener('click', event => {
  const option = event.target.closest('[data-locale]');
  if (!option) return;
  languagePicker.open = false;
  languagePicker.querySelector('summary').focus();
  if (option.dataset.locale === locale) return;
  localStorage.setItem('forma_locale', option.dataset.locale);
  location.reload();
});
document.addEventListener('click', event => {
  if (!languagePicker.contains(event.target)) languagePicker.open = false;
});
languagePicker.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !languagePicker.open) return;
  event.preventDefault();
  languagePicker.open = false;
  languagePicker.querySelector('summary').focus();
});
}
