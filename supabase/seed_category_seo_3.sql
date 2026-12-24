-- JEDNOKRATNO (prosinac 2026.): SEO tekstovi za kategorije dodane nakon seed_category_seo_2.sql (bunda, suknje).
-- Upisuje samo u kategorije s tim slugom i samo prazna polja, pa ne briše ono što je upisano u adminu.
-- Samo potvrđene tvrdnje (isprobavanje u Mepas Mallu, dostava samo u BiH, zamjena 15 dana, veličine ovisno o modelu).
-- Materijal se namjerno ne spominje (nije potvrđen).
begin;

create temporary table seo (slug text primary key, meta_title text, meta_description text, description text, seo_text text, faq jsonb) on commit drop;

insert into seo values
('bunda',
 'Ženske bunde Mostar | Elegantne zimske bunde',
 'Elegantne ženske bunde uz svečanu haljinu, kostim ili traperice. Isprobajte u Mepas Mallu u Mostaru ili naručite s dostavom po BiH.',
 'Elegantne ženske bunde za hladne dane i svečane prilike.',
 $t$## Ženske bunde u Mostaru
Bunda je komad koji zimi upotpunjuje i svečanu i svakodnevnu kombinaciju. Uz dugu večernju haljinu daje raskošan izgled na zimskoj svadbi ili proslavi, a uz hlače i čizme toplu eleganciju za svaki dan.

## Kako odabrati bundu
Kraća bunda lijepo stoji uz haljine do koljena i hlače, a duža uz duge haljine i kapute. Boju birajte prema torbici i cipelama: neutralni tonovi slažu se gotovo sa svime.

## Isprobajte u butiku
Sve modele možete isprobati u našem butiku u Mepas Mallu u Mostaru, bez najave. Online narudžbe šaljemo na adrese u BiH, uz plaćanje pouzećem, a zamjena je moguća u roku od 15 dana.$t$,
 jsonb_build_array(
   jsonb_build_object('question', 'Mogu li bundu isprobati prije kupnje?', 'answer', 'Da, sve modele možete isprobati u našem butiku u Mepas Mallu u Mostaru, bez najave.'),
   jsonb_build_object('question', 'Šaljete li bunde po BiH?', 'answer', 'Da, online narudžbe šaljemo na adrese u BiH za 3 do 5 dana, uz plaćanje pouzećem.'),
   jsonb_build_object('question', 'Mogu li zamijeniti bundu?', 'answer', 'Da, u roku od 15 dana, ako nema tragova nošenja. Zamjena se radi u trgovini.')
 )),
('suknje',
 'Ženske suknje Mostar | Elegantne i svečane suknje',
 'Elegantne ženske suknje za posao, svečane prilike i svaki dan. Isprobajte u Mepas Mallu u Mostaru ili naručite s dostavom po BiH.',
 'Elegantne i svečane ženske suknje za posao, proslave i svaki dan.',
 $t$## Ženske suknje u Mostaru
Suknja je jedan od najsvestranijih komada u ormaru. Uz košulju i salonke dobivate elegantan poslovni izgled, a uz svečanu bluzu i štikle kombinaciju za proslavu, krštenje ili večernji izlazak.

## Kako kombinirati suknju
Uske i midi suknje lijepo idu uz salonke i polusalonke, a šire i duže uz sandale na petu i manju torbicu. Za hladnije dane suknju kombinirajte s čizmama na petu i kaputom.

## Isprobajte u butiku
Sve modele možete isprobati u našem butiku u Mepas Mallu u Mostaru, bez najave. Veličine ovise o modelu i vidite ih na stranici svakog proizvoda. Online narudžbe šaljemo na adrese u BiH, uz plaćanje pouzećem.$t$,
 jsonb_build_array(
   jsonb_build_object('question', 'Mogu li suknju isprobati prije kupnje?', 'answer', 'Da, sve modele možete isprobati u našem butiku u Mepas Mallu u Mostaru, bez najave.'),
   jsonb_build_object('question', 'Koje veličine imate?', 'answer', 'Veličine ovise o modelu. Dostupne veličine vidite na stranici svakog proizvoda.'),
   jsonb_build_object('question', 'Mogu li zamijeniti suknju?', 'answer', 'Da, u roku od 15 dana, ako nema tragova nošenja. Zamjena se radi u trgovini.')
 ));

update public.categories c set
  meta_title = coalesce(nullif(c.meta_title, ''), s.meta_title),
  meta_description = coalesce(nullif(c.meta_description, ''), s.meta_description),
  description = coalesce(nullif(c.description, ''), s.description),
  seo_text = coalesce(nullif(c.seo_text, ''), s.seo_text),
  faq = case when c.faq is null or jsonb_array_length(c.faq) = 0 then s.faq else c.faq end
from seo s
where c.slug = s.slug;

-- Provjera: aktivne kategorije bez SEO teksta.
select slug, name from public.categories where is_active and (seo_text is null or seo_text = '') order by slug;

commit;
