-- Run as project owner in SQL Editor. Exact title match only; no other recipes are deleted.
begin;
delete from public.recipes where lower(trim(title)) in (
 'паста с томатами и базиликом','овсянка с ягодами','тост с авокадо и яйцом',
 'крем-суп из тыквы','салат по-гречески','ризотто с грибами','яблочный крамбл','шоколадный мусс'
);
commit;
